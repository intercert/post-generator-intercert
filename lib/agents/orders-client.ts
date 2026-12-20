// Chamadas da tela Pedidos às rotas /api/agentes/pedidos. As rotas lentas (criar, executar) mandam espaços até terminar e
// põem o erro no corpo; as rápidas usam o status. As mensagens de erro vêm em português.
import { apiJson, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { RequestDetail, RequestView } from '@/lib/agents/order-types';
import type { Briefing } from '@/lib/agents/task-types';

const NETWORK_ERROR = 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.';

async function slowPost<T>(url: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, jsonRequest('POST', body));
  } catch {
    throw new Error(NETWORK_ERROR);
  }
  if (!res.ok) {
    // O proxy cortou a conexão antes do corpo (502 a 504): o trabalho pode ter continuado no servidor
    throw new Error('O servidor demorou demais para responder. O pedido pode ter continuado: atualize a lista em instantes.');
  }
  try {
    return await readKeepAliveJson<T>(res, 'O servidor respondeu algo que não deu para ler.');
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('O servidor demorou demais para responder. O pedido pode ter continuado: atualize a lista em instantes.');
    throw error;
  }
}

export interface CreatedOrder {
  pedido: RequestDetail;
  avisos: string[];
  usouIa: boolean;
}

export const createOrder = (briefing: Briefing) => slowPost<CreatedOrder>('/api/agentes/pedidos', { briefing });

export const runOrder = (id: string, refazer = false) => slowPost<{ pedido: RequestDetail; execucao: { executadas: number; falhas: number; interrompida: string | null } }>(`/api/agentes/pedidos/${encodeURIComponent(id)}/executar`, refazer ? { refazer: true } : {});

export const listOrders = () => apiJson<{ pedidos: RequestView[] }>('/api/agentes/pedidos', { cache: 'no-store' }).then((r) => r.pedidos);

export const getOrder = (id: string) => apiJson<{ pedido: RequestDetail }>(`/api/agentes/pedidos/${encodeURIComponent(id)}`, { cache: 'no-store' }).then((r) => r.pedido);

export const cancelOrder = (id: string) => apiJson<{ pedido: RequestDetail }>(`/api/agentes/pedidos/${encodeURIComponent(id)}/cancelar`, jsonRequest('POST')).then((r) => r.pedido);
