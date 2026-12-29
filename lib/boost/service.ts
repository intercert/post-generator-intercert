// O "Impulsionar" de ponta a ponta. Sem Next e sem Prisma: contas, provedores e registro entram por parâmetro.
// Garantias: nada é criado sem o pedido confirmado; tudo nasce pausado; uma falha no meio apaga o que foi criado ou
// registra o que sobrou; o mesmo post não ganha duas campanhas; o token passa por guardProvider e nunca sai daqui.
import type { AdsConfigRepo } from '@/lib/ads/config';
import type { AdsProvider } from '@/lib/ads/meta-ads';
import { ApiError } from '@/lib/api-error';
import type { BoostProvider, FacebookPage } from '@/lib/boost/meta-boost';
import type { BoostRecord, BoostRepo, BoostMedia } from '@/lib/boost/repo';
import { addDays, maxDailyCents, parseBoostInput, todayBR, totalCents } from '@/lib/boost/rules';
import type { BoostOptions, BoostView } from '@/lib/boost/types';
import type { TrackedLink } from '@/lib/capture/types';
import { guardProvider } from '@/lib/publishing/account-health';
import type { AccountRepo } from '@/lib/publishing/instagram-account';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';

export const NO_PERMISSION =
  'O token da Meta guardado não tem a permissão ads_management, necessária para criar campanhas. Gere um novo token com ads_management, ads_read, pages_show_list e as permissões do Instagram, e reconecte em Ajustes > Instagram.';
/** Um registro parado em `criando` por mais que isto (servidor caiu no meio) pode ser liberado. */
const STALE_MS = 15 * 60 * 1000;

export interface BoostDeps {
  accounts: AccountRepo;
  configs: AdsConfigRepo;
  ads: Pick<AdsProvider, 'lerConta' | 'lerPermissoes'>;
  provider: BoostProvider;
  boosts: BoostRepo;
  links: { list(workspaceId: string): Promise<TrackedLink[]> };
  /** Endereço HTTPS público do painel, ou nulo (sem ele não há link rastreado no anúncio). */
  baseUrl: string | null;
  workspaceId: string;
  env?: Env;
  now?: () => Date;
}

export function managerUrl(adAccountId: string, campaignId: string | null): string | null {
  if (!campaignId) return null;
  return `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${encodeURIComponent(adAccountId)}&selected_campaign_ids=${encodeURIComponent(campaignId)}`;
}

export function boostView(r: BoostRecord): BoostView {
  return {
    id: r.id,
    estado: r.estado,
    titulo: r.titulo,
    diarioCentavos: r.diarioCentavos,
    totalCentavos: r.totalCentavos,
    inicio: r.inicio,
    fim: r.fim,
    motivo: r.motivo,
    gerenciadorUrl: managerUrl(r.adAccountId, r.campaignId),
    createdAt: r.createdAt.toISOString()
  };
}

/** O registro que ainda segura o post. Um período já encerrado não segura mais: a trava é solta aqui. */
async function lockOf(deps: BoostDeps, mediaRowId: string, now: Date): Promise<BoostRecord | null> {
  const locked = await deps.boosts.findLocked(deps.workspaceId, mediaRowId);
  if (!locked) return null;
  if (locked.estado === 'criado' && locked.fim < todayBR(now)) {
    await deps.boosts.update(deps.workspaceId, locked.id, { trava: null });
    return null;
  }
  return locked;
}

interface Ready {
  media: BoostMedia;
  token: string;
  adAccountId: string;
  conta: string;
  pagina: FacebookPage;
  provider: BoostProvider;
}

/** Tudo o que precisa estar certo antes de gastar um pedido de criação. */
async function prepare(deps: BoostDeps, mediaRowId: string): Promise<Ready> {
  const { workspaceId } = deps;
  const media = await deps.boosts.media(workspaceId, mediaRowId);
  if (!media) throw new ApiError('Não encontrei esse post publicado nesta empresa.', 404);

  const key = readEncryptionKey(deps.env);
  const account = await deps.accounts.find(workspaceId);
  if (!account) throw new ApiError('Conecte o Instagram antes de impulsionar (Ajustes > Instagram).', 400);
  if (account.estado === 'vencida' || account.estado === 'revogada') {
    throw new ApiError('A Meta recusou o token guardado. Reconecte em Ajustes > Instagram.', 400);
  }
  if (account.igUserId !== media.igUserId) throw new ApiError('Esse post é de outra conta do Instagram, diferente da conectada agora.', 409);
  const config = await deps.configs.find(workspaceId);
  if (!config) throw new ApiError('Informe a conta de anúncios antes (Resultados, visão Anúncios).', 400);

  const token = decryptToken(account.tokenCifrado, key);
  const ctx = { accounts: deps.accounts, workspaceId, account };
  const ads = guardProvider({ lerConta: deps.ads.lerConta, lerPermissoes: deps.ads.lerPermissoes }, ctx);
  const provider = guardProvider(deps.provider, ctx);

  if (!(await ads.lerPermissoes(token)).includes('ads_management')) throw new ApiError(NO_PERMISSION, 403);
  const conta = await ads.lerConta(token, config.adAccountId);
  if (conta.moeda !== 'BRL') throw new ApiError(`A conta de anúncios está em ${conta.moeda}. O teto do sistema é em reais: só impulsionamos por contas em BRL.`, 400);
  if (!conta.ativa) throw new ApiError('A Meta informa que a conta de anúncios não está ativa. Confira no Gerenciador de Anúncios.', 400);
  const pagina = await provider.paginaDoInstagram(token, account.igUserId);
  if (!pagina) {
    throw new ApiError('Não encontrei uma Página do Facebook ligada a este Instagram com o token guardado. Confira a ligação e se o token tem pages_show_list.', 400);
  }
  return { media, token, adAccountId: config.adAccountId, conta: conta.nome, pagina, provider };
}

const activeLinks = async (deps: BoostDeps) => (deps.baseUrl ? (await deps.links.list(deps.workspaceId)).filter((l) => l.ativo) : []);

/** O que a janela precisa mostrar antes do formulário. Só lê: nada é criado. */
export async function boostOptions(deps: BoostDeps, mediaRowId: string): Promise<BoostOptions> {
  const now = deps.now?.() ?? new Date();
  const locked = await lockOf(deps, mediaRowId, now);
  const registro = locked ? boostView(locked) : null;
  try {
    const ready = await prepare(deps, mediaRowId);
    return {
      estado: 'ok',
      tetoDiarioCentavos: maxDailyCents(deps.env),
      amanha: addDays(todayBR(now), 1),
      pagina: ready.pagina.nome,
      conta: ready.conta,
      links: (await activeLinks(deps)).map((l) => ({ codigo: l.codigo, titulo: l.titulo })),
      registro
    };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return { estado: 'indisponivel', mensagem: error.message, registro };
  }
}

function refusalMessage(etapa: string, error: unknown): string {
  if (error instanceof MetaRefusal) {
    if (error.code === 10 || error.code === 200) return NO_PERMISSION;
    if (/beneficiar|payer|pagador/i.test(error.detail)) {
      return `A Meta pede a identificação verificada do beneficiário e do pagador para criar ${etapa}. O sistema não declara isso por você: crie esta campanha no Gerenciador de Anúncios.`;
    }
    const code = error.code === undefined ? '' : ` (código ${error.code})`;
    return `A Meta recusou a criação ${etapa}.${error.detail ? ` Resposta da Meta: ${error.detail}` : ''}${code}`;
  }
  return `Não houve resposta clara da Meta ao criar ${etapa}.`;
}

export async function createBoost(deps: BoostDeps, body: Record<string, unknown>): Promise<BoostView> {
  const now = deps.now?.() ?? new Date();
  const input = parseBoostInput(body, now, maxDailyCents(deps.env));
  const { workspaceId } = deps;

  // Mesmo envio repetido (clique duplo, reenvio do navegador): devolve o registro, sem criar nada
  const repeated = await deps.boosts.findByKey(workspaceId, input.chave);
  if (repeated) return boostView(repeated);
  if (await lockOf(deps, input.midia, now)) throw new ApiError('Já existe uma campanha deste post criada pelo sistema. Confira no Gerenciador de Anúncios.', 409);

  const ready = await prepare(deps, input.midia);
  const { media, token, adAccountId, pagina, provider } = ready;

  let link: string | null = null;
  if (input.linkCodigo) {
    const found = (await activeLinks(deps)).find((l) => l.codigo === input.linkCodigo);
    if (!found || !deps.baseUrl) throw new ApiError('O link rastreado escolhido não está disponível.', 400);
    link = `${deps.baseUrl}/c/${found.codigo}`;
  }

  // A elegibilidade é uma ajuda: se a leitura falhar, a própria Meta recusa na criação do criativo
  const eligible = await provider.podeImpulsionar(token, media.mediaId).catch(() => true);
  if (!eligible) throw new ApiError('A Meta informa que este post não pode virar anúncio (por exemplo, música com direitos autorais ou efeito interativo).', 400);

  const titulo = `Impulsionar: ${(media.legenda ?? 'post do Instagram').replace(/\s+/g, ' ').trim().slice(0, 60)} (${input.inicio})`;
  const totalCentavos = totalCents(input.diarioCentavos, input.inicio, input.fim);
  const record = await deps.boosts.create({
    workspaceId,
    mediaRowId: media.id,
    chave: input.chave,
    titulo,
    adAccountId,
    diarioCentavos: input.diarioCentavos,
    totalCentavos,
    inicio: input.inicio,
    fim: input.fim,
    publico: JSON.stringify({ pais: 'BR', idadeMin: input.idadeMin, idadeMax: input.idadeMax, genero: input.genero }),
    linkCodigo: input.linkCodigo
  });
  if (!record) {
    const same = await deps.boosts.findByKey(workspaceId, input.chave);
    if (same) return boostView(same);
    throw new ApiError('Já existe uma campanha deste post sendo criada.', 409);
  }

  const ids: { campaignId?: string; adSetId?: string; creativeId?: string; adId?: string } = {};
  const save = (patch: typeof ids) => {
    Object.assign(ids, patch);
    return deps.boosts.update(workspaceId, record.id, patch);
  };
  let etapa = 'da campanha';
  try {
    const comLink = link !== null;
    await save({ campaignId: await provider.criarCampanha(token, adAccountId, titulo, comLink) });
    etapa = 'do conjunto de anúncios';
    await save({
      adSetId: await provider.criarConjunto(token, adAccountId, {
        nome: titulo,
        campaignId: ids.campaignId!,
        pageId: pagina.id,
        totalCentavos,
        inicio: input.inicio,
        fim: input.fim,
        idadeMin: input.idadeMin,
        idadeMax: input.idadeMax,
        genero: input.genero,
        comLink
      })
    });
    etapa = 'do criativo';
    await save({ creativeId: await provider.criarCriativo(token, adAccountId, { nome: titulo, pageId: pagina.id, igUserId: media.igUserId, mediaId: media.mediaId, link }) });
    etapa = 'do anúncio';
    await save({ adId: await provider.criarAnuncio(token, adAccountId, titulo, ids.adSetId!, ids.creativeId!) });
    return boostView(await deps.boosts.update(workspaceId, record.id, { estado: 'criado' }));
  } catch (error) {
    // Apagar a campanha leva junto o conjunto e o anúncio; o criativo é apagado à parte
    const left: string[] = [];
    for (const [nome, id] of [['campanha', ids.campaignId], ['criativo', ids.creativeId]] as const) {
      if (!id) continue;
      try {
        await provider.apagar(token, id);
      } catch {
        left.push(`${nome} ${id}`);
      }
    }
    // Sem recusa clara logo na campanha não se sabe se ela nasceu na Meta
    const uncertain = !ids.campaignId && !(error instanceof MetaRefusal);
    const estado = left.length || uncertain ? 'incompleto' : 'falhou';
    const aviso = left.length
      ? ` Não consegui apagar: ${left.join(', ')}. Ficou pausado; apague no Gerenciador de Anúncios.`
      : uncertain
        ? ' Pode ter ficado uma campanha pausada na Meta: confira no Gerenciador de Anúncios.'
        : ids.campaignId
          ? ' O que já tinha sido criado foi apagado.'
          : ' Nada foi criado.';
    const motivo = `${refusalMessage(etapa, error)}${aviso}`;
    const stillThere = ids.campaignId && left.some((item) => item.startsWith('campanha'));
    try {
      await deps.boosts.update(workspaceId, record.id, {
        estado,
        motivo,
        trava: estado === 'falhou' ? null : media.id,
        campaignId: stillThere ? ids.campaignId : null
      });
    } catch {
      console.error('Impulsionar: não foi possível registrar a falha.', motivo);
    }
    if (!(error instanceof ApiError)) console.error('Impulsionar:', error);
    throw new ApiError(motivo, error instanceof ApiError ? error.status : 500);
  }
}

/**
 * Solta a trava de um registro para permitir criar outra campanha do mesmo post. Só mexe no registro do painel: nada
 * muda na Meta.
 */
export async function releaseBoost(deps: Pick<BoostDeps, 'boosts' | 'workspaceId' | 'now'>, id: string): Promise<BoostView> {
  const record = await deps.boosts.find(deps.workspaceId, id);
  if (!record) throw new ApiError('Registro não encontrado.', 404);
  const now = deps.now?.() ?? new Date();
  if (record.estado === 'criando' && now.getTime() - record.updatedAt.getTime() < STALE_MS) {
    throw new ApiError('A criação ainda está em andamento. Aguarde alguns minutos.', 409);
  }
  return boostView(await deps.boosts.update(deps.workspaceId, id, { trava: null }));
}
