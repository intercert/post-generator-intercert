// Pedidos do painel do Estrategista às rotas /api/agentes/estrategista. Sem estado de tela: só falar com o servidor.
import { apiJson, jsonRequest, errorFrom, readKeepAliveJson } from '@/lib/api-client';
import type { SuggestionEdit, SuggestionView } from '@/lib/agents/suggestions';

const SERVER_DOWN = 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.';

export async function fetchSuggestions(month: string, signal?: AbortSignal): Promise<SuggestionView[]> {
  const { sugestoes } = await apiJson<{ sugestoes: SuggestionView[] }>(`/api/agentes/estrategista?mes=${month}`, { cache: 'no-store', signal });
  return sugestoes;
}

/** Pede a pauta do mês. A IA demora: o servidor responde 200 na hora e manda espaços até terminar, com o erro no corpo. */
export async function requestPlan(month: string, quantidade: number): Promise<{ sugestoes: SuggestionView[]; descartadas: number }> {
  let res: Response;
  try {
    res = await fetch('/api/agentes/estrategista', jsonRequest('POST', { mes: month, quantidade }));
  } catch {
    throw new Error(SERVER_DOWN);
  }
  if (!res.ok) throw new Error(await errorFrom(res, 'O servidor não conseguiu montar a pauta.'));
  return readKeepAliveJson<{ sugestoes: SuggestionView[]; descartadas: number }>(res, 'O servidor devolveu uma resposta que não deu para ler.');
}

export async function decideSuggestion(id: string, body: { acao: 'aprovar'; edicao?: SuggestionEdit } | { acao: 'recusar' }): Promise<SuggestionView> {
  const { sugestao } = await apiJson<{ sugestao: SuggestionView }>(`/api/agentes/estrategista/${id}`, jsonRequest('PATCH', body));
  return sugestao;
}
