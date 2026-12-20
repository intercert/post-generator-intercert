// Chamadas da tela Funil às rotas /api/agentes/funil, exatamente como o contrato do cabeçalho de lib/agents/funnel-types.ts:
//   GET    /api/agentes/funil                            → { funis }
//   POST   /api/agentes/funil        { briefing }        → { funil, tarefaId }   (keep-alive, IA)
//   GET    /api/agentes/funil/[id]                       → { funil }
//   PATCH  /api/agentes/funil/[id]   { titulo?, pecas? } → { funil }
//   POST   /api/agentes/funil/[id]/arquivar              → { funil }
//   POST   /api/agentes/funil/[id]/enviar { pecaIds?, etapa? } → { requestId, enviadas }
//   POST   /api/agentes/funil/[id]/pecas/[pecaId]/texto  → { peca }              (keep-alive, IA)
// As rotas lentas respondem 200 na hora e mandam espaços até terminar, com o erro no corpo ({ error }); as rápidas usam o
// status. `post` lê as duas formas, então uma mudança de uma rota para a outra não quebra a tela. Mensagens em português.
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { FunnelBrief, FunnelListItem, FunnelPieceEdit, FunnelPieceView, FunnelStage, FunnelView } from '@/lib/agents/funnel-types';

const NETWORK_ERROR = 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.';
const FALLBACK_ERROR = 'O servidor não conseguiu concluir o pedido.';
const SLOW_ERROR = 'O servidor demorou demais para responder. O trabalho pode ter continuado: atualize a tela em instantes.';

const base = '/api/agentes/funil';
const funnelUrl = (id: string) => `${base}/${encodeURIComponent(id)}`;

/** POST (ou PATCH) cuja resposta pode vir com espaços na frente e o erro no corpo. */
async function slowRequest<T>(url: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error(NETWORK_ERROR);
  }
  if (!res.ok) throw new Error(await errorFrom(res, FALLBACK_ERROR));
  try {
    return await readKeepAliveJson<T>(res, 'O servidor respondeu algo que não deu para ler.');
  } catch (error) {
    // Corpo cortado no meio (o proxy fechou a conexão depois do 200)
    if (error instanceof SyntaxError) throw new Error(SLOW_ERROR);
    throw error;
  }
}

export const listFunnels = () => apiJson<{ funis: FunnelListItem[] }>(base, { cache: 'no-store' }).then((r) => r.funis);

export const getFunnel = (id: string) => apiJson<{ funil: FunnelView }>(funnelUrl(id), { cache: 'no-store' }).then((r) => r.funil);

/** O Arquiteto de funil monta o plano (demora): devolve o funil em rascunho e a tarefa que espera na caixa de Aprovações. */
export const createFunnel = (briefing: FunnelBrief) => slowRequest<{ funil: FunnelView; tarefaId: string }>(base, jsonRequest('POST', { briefing }));

/** Muda o título do funil e/ou campos de peças; só os campos mandados mudam. */
export const updateFunnel = (id: string, body: { titulo?: string; pecas?: FunnelPieceEdit[] }) => apiJson<{ funil: FunnelView }>(funnelUrl(id), jsonRequest('PATCH', body)).then((r) => r.funil);

export const archiveFunnel = (id: string) => apiJson<{ funil: FunnelView }>(`${funnelUrl(id)}/arquivar`, jsonRequest('POST')).then((r) => r.funil);

/** Manda peças do Instagram para a agência (cada uma vira parte de um Pedido). Mande `pecaIds` OU `etapa`. */
export const sendPieces = (id: string, target: { pecaIds: string[] } | { etapa: FunnelStage }) =>
  slowRequest<{ requestId: string; enviadas: number }>(`${funnelUrl(id)}/enviar`, jsonRequest('POST', target));

/** Escreve o texto de uma peça de apoio (demora); devolve a peça já com o texto. */
export const writePieceText = (id: string, pieceId: string) =>
  slowRequest<{ peca: FunnelPieceView }>(`${funnelUrl(id)}/pecas/${encodeURIComponent(pieceId)}/texto`, jsonRequest('POST', {})).then((r) => r.peca);
