// Chamadas da tela Funil às rotas de medição, como o contrato de lib/agents/funnel-results-types.ts:
//   GET  /api/agentes/funil/[id]/resultados                         → { resultados }
//   POST /api/agentes/funil/[id]/vinculo { pecaId, date, slot }     → { peca }
//   POST /api/agentes/funil/[id]/vinculo { pecaId, desligar: true } → { peca }
//   GET  /api/posts                                                 → { posts } (os posts salvos da empresa, para o seletor)
// Rotas rápidas: o erro vem no status e `apiJson` lê a mensagem em português.
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { FunnelResults } from '@/lib/agents/funnel-results-types';
import type { FunnelPieceView } from '@/lib/agents/funnel-types';

const funnelUrl = (id: string) => `/api/agentes/funil/${encodeURIComponent(id)}`;

export const getResults = (id: string) => apiJson<{ resultados: FunnelResults }>(`${funnelUrl(id)}/resultados`, { cache: 'no-store' }).then((r) => r.resultados);

/** Liga a peça ao post (dia e posição) ou, com `null`, desliga. Devolve a peça já atualizada. */
export const linkPiecePost = (id: string, pieceId: string, post: { date: string; slot: number } | null) =>
  apiJson<{ peca: FunnelPieceView }>(`${funnelUrl(id)}/vinculo`, jsonRequest('POST', post ? { pecaId: pieceId, date: post.date, slot: post.slot } : { pecaId: pieceId, desligar: true })).then((r) => r.peca);

/** Os posts salvos da empresa (só o que o seletor mostra). */
export const listSavedPosts = () => apiJson<{ posts: Array<{ date: string; slot: number; titulo: string }> }>('/api/posts', { cache: 'no-store' }).then((r) => r.posts.map((p) => ({ date: p.date, slot: p.slot, titulo: p.titulo })));
