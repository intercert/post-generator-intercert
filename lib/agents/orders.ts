// Os casos de uso dos pedidos (criar, executar, cancelar), sem Next: as rotas só leem o pedido HTTP e chamam isto.
// O repositório e a IA entram por parâmetro, então os testes não usam banco, rede nem chave de API.
import { ApiError } from '@/lib/api-error';
import type { Brand } from '@/lib/brand';
import { parseBriefing, planRequest, type CoordinatorDeps } from '@/lib/agents/coordinator';
import { executeRequest, type ExecuteResult, type ExecutorDeps } from '@/lib/agents/executor';
import type { OrderRepo } from '@/lib/agents/order-repo';
import type { RequestDetail } from '@/lib/agents/order-types';

export interface CreatedOrder {
  pedido: RequestDetail;
  avisos: string[];
  usouIa: boolean;
}

/** Cria o pedido: confere o briefing, o coordenador monta o plano e o pedido e as tarefas são gravados (nada roda ainda). */
export async function createOrder(repo: OrderRepo, workspaceId: string, rawBriefing: unknown, deps: CoordinatorDeps = {}): Promise<CreatedOrder> {
  const briefing = parseBriefing(rawBriefing);
  const brand: Brand | null = await repo.loadBrand(workspaceId);
  const plan = await planRequest(briefing, brand, { ...deps, workspaceId });
  const id = await repo.createRequest(workspaceId, briefing, plan.tarefas);
  const pedido = await repo.detail(workspaceId, id);
  if (!pedido) throw new ApiError('Não foi possível ler o pedido que acabou de ser criado.', 500);
  return { pedido, avisos: plan.avisos, usouIa: plan.usouIa };
}

/** Roda as tarefas pendentes do pedido e devolve o pedido como ficou. */
export async function runOrder(repo: OrderRepo, deps: ExecutorDeps, id: string, options: { retryFailed?: boolean } = {}): Promise<{ pedido: RequestDetail; execucao: ExecuteResult }> {
  const execucao = await executeRequest(deps, id, options);
  const pedido = await repo.detail(deps.workspaceId, id);
  if (!pedido) throw new ApiError('Pedido não encontrado.', 404);
  return { pedido, execucao };
}

export async function cancelOrder(repo: OrderRepo, workspaceId: string, id: string, now: Date = new Date()): Promise<RequestDetail> {
  const outcome = await repo.cancel(workspaceId, id, now);
  if (outcome === 'nao-encontrado') throw new ApiError('Pedido não encontrado.', 404);
  if (outcome === 'ja-cancelado') throw new ApiError('Este pedido já foi cancelado.', 409);
  if (outcome === 'concluido') throw new ApiError('Este pedido já foi concluído; não há o que cancelar.', 409);
  const pedido = await repo.detail(workspaceId, id);
  if (!pedido) throw new ApiError('Pedido não encontrado.', 404);
  return pedido;
}

/** Um id de pedido que vem da URL: só confere o formato para não consultar o banco à toa. */
export function parseOrderId(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(value)) throw new ApiError('Pedido não encontrado.', 404);
  return value;
}
