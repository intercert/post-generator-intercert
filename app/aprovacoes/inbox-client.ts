// Chamadas da tela Aprovações às rotas /api/agentes. Só tipos entram de lib/agents (nada de servidor vai para o navegador).
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { AutonomyResponse } from '@/lib/agents/autonomy-settings';
import type { BatchResult, DecisionResult } from '@/lib/agents/decide';
import type { InboxResponse } from '@/lib/agents/inbox';

export interface InboxFilterState {
  agente: string;
  tipo: string;
}

export function inboxUrl(filter: InboxFilterState): string {
  const params = new URLSearchParams();
  if (filter.agente) params.set('agente', filter.agente);
  if (filter.tipo) params.set('tipo', filter.tipo);
  const query = params.toString();
  return `/api/agentes/aprovacoes${query ? `?${query}` : ''}`;
}

export type DecisionBody = { acao: 'aprovar'; edicao?: Record<string, unknown> } | { acao: 'recusar'; motivo?: string };

export async function decideItem(id: string, body: DecisionBody): Promise<DecisionResult> {
  const data = await apiJson<{ resultado: DecisionResult }>(`/api/agentes/aprovacoes/${encodeURIComponent(id)}`, jsonRequest('POST', body));
  return data.resultado;
}

export interface BatchResponse {
  resultados: BatchResult[];
  decididos: number;
  falhas: number;
}

export function decideMany(acao: 'aprovar' | 'recusar', ids: string[]): Promise<BatchResponse> {
  return apiJson<BatchResponse>('/api/agentes/aprovacoes/lote', jsonRequest('POST', { acao, ids, confirmar: true }));
}

export const fetchAutonomy = (): Promise<AutonomyResponse> => apiJson<AutonomyResponse>('/api/agentes/autonomia', { cache: 'no-store' });

export const saveAutonomy = (body: { agente: string; autonomia?: string; ativo?: boolean }): Promise<AutonomyResponse> =>
  apiJson<AutonomyResponse>('/api/agentes/autonomia', jsonRequest('PUT', body));

export type { InboxResponse };
