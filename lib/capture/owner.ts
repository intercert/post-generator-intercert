// O que as rotas do DONO (com login) repartem: o endereço público e o link sem o id da empresa.
import type { LinkView, TrackedLink } from '@/lib/capture/types';

/** O endereço público do app, ou nulo se não foi configurado (a tela avisa; nunca se adivinha o domínio). */
export function captureBaseUrl(env: Record<string, string | undefined> = process.env): string | null {
  const raw = env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
  return raw && /^https:\/\/[^\s/]+/.test(raw) ? raw : null;
}

export function linkView(link: TrackedLink): LinkView {
  const { id, codigo, titulo, destino, origem, date, slot, funnelId, pieceId, ativo, naBio, cliques, createdAt } = link;
  return { url: link.url ?? null, id, codigo, titulo, destino, origem, date, slot, funnelId, pieceId, ativo, naBio, cliques, createdAt };
}
