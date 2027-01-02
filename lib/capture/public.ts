// O que as rotas PÚBLICAS fazem (sem login): abrir um link, contar o clique, receber o formulário e montar a bio. Código
// errado, inexistente ou desativado responde sempre igual (404). Nada de dado interno nem de outra empresa sai daqui.
import { ApiError } from '@/lib/api-error';
import { isCode, leadOriginOf, newCode, parseForm, siteUrlOf, whatsappUrl } from '@/lib/capture/capture';
import type { CaptureRepo } from '@/lib/capture/repo';
import { DEFAULT_CONSENT, type BioView, type PublicLinkView, type TrackedLink } from '@/lib/capture/types';

export interface PublicDeps {
  repo: CaptureRepo;
  now?: () => Date;
}

export const notFound = (): ApiError => new ApiError('Este link não está disponível.', 404);

/** O mesmo contato pelo mesmo link neste intervalo não vira um segundo lead. */
export const REPEAT_WINDOW_MS = 24 * 60 * 60 * 1000;

async function openLink(deps: PublicDeps, codigo: string): Promise<TrackedLink> {
  if (!isCode(codigo)) throw notFound();
  const link = await deps.repo.findByCode(codigo);
  if (!link || !link.ativo) throw notFound();
  return link;
}

/** Abre o link e, com `count`, soma um clique. */
export async function openPublicLink(deps: PublicDeps, codigo: string, count: boolean): Promise<PublicLinkView> {
  const link = await openLink(deps, codigo);
  if (count) await deps.repo.addClick(link.workspaceId, link.id);
  const [config, empresa] = await Promise.all([deps.repo.config(link.workspaceId, newCode), deps.repo.companyName(link.workspaceId)]);
  // O número saiu da configuração: o link de WhatsApp volta a mostrar o formulário
  const direct = link.destino === 'whatsapp' && config.whatsapp ? whatsappUrl(config.whatsapp, link.titulo, link.codigo) : null;
  const site = link.destino === 'site' && link.url ? siteUrlOf(link.url, link.codigo, link.origem) : null;
  return {
    titulo: link.titulo,
    empresa,
    modo: site ? 'site' : direct ? 'whatsapp' : 'formulario',
    ...(site ? { siteUrl: site } : {}),
    whatsappUrl: direct,
    aceite: config.aceiteTexto ?? DEFAULT_CONSENT,
    politicaUrl: config.politicaUrl
  };
}

/** Grava o contato. A empresa e a origem vêm do link; o que o visitante disser além de nome e contato é ignorado. */
export async function submitForm(deps: PublicDeps, codigo: string, body: unknown): Promise<void> {
  const link = await openLink(deps, codigo);
  // Campo-isca: gente não o vê; quem o preenche é robô. A resposta é a de sucesso, para ele não aprender nada.
  if (typeof body === 'object' && body !== null && (body as Record<string, unknown>).site) return;
  const { nome, contato } = parseForm(body);
  const now = (deps.now ?? (() => new Date()))();
  if (await deps.repo.hasRecentLead(link.workspaceId, link.id, contato, new Date(now.getTime() - REPEAT_WINDOW_MS))) return;
  const config = await deps.repo.config(link.workspaceId, newCode);
  await deps.repo.createLead(link.workspaceId, {
    nome,
    contato,
    origem: leadOriginOf(link.origem),
    funnelId: link.funnelId,
    pieceId: link.pieceId,
    linkId: link.id,
    aceiteEm: now,
    aceiteTexto: config.aceiteTexto ?? DEFAULT_CONSENT
  });
}

export async function openBio(deps: PublicDeps, codigo: string): Promise<BioView> {
  const found = isCode(codigo) ? await deps.repo.findByBioCode(codigo) : null;
  if (!found) throw notFound();
  const [links, empresa] = await Promise.all([deps.repo.list(found.workspaceId), deps.repo.companyName(found.workspaceId)]);
  return { empresa, links: links.filter((l) => l.ativo && l.naBio).map((l) => ({ titulo: l.titulo, codigo: l.codigo })) };
}
