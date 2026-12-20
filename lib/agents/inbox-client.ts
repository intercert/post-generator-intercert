// Chamadas da tela Aprovações às rotas /api/agentes. Só tipos entram de lib/agents (nada de servidor vai para o navegador).
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { AutonomyResponse } from '@/lib/agents/autonomy-settings';
import type { BatchResult, DecisionResult } from '@/lib/agents/decide';
import type { ClientLinkStatus } from '@/lib/agents/client-approval';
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

/** Gera o link do cliente para a tarefa. O endereço (com o código) só vem aqui, uma vez; o servidor não o guarda. */
export const createClientLink = (taskId: string): Promise<{ url: string; expiraEm: string }> =>
  apiJson<{ url: string; expiraEm: string }>('/api/agentes/cliente-link', jsonRequest('POST', { taskId }));

export const cancelClientLink = (taskId: string): Promise<{ cancelados: number }> => apiJson<{ cancelados: number }>('/api/agentes/cliente-link/cancelar', jsonRequest('POST', { taskId }));

export const fetchClientLink = async (taskId: string): Promise<ClientLinkStatus | null> =>
  (await apiJson<{ link: ClientLinkStatus | null }>(`/api/agentes/cliente-link?taskId=${encodeURIComponent(taskId)}`, { cache: 'no-store' })).link;
