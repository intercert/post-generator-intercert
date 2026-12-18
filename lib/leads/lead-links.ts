// O vínculo de um lead com um funil e uma peça: confere, na empresa do pedido, que os dois existem (INV-3). Sem Prisma aqui:
// quem chama passa a leitura do funil (nos testes, uma de mentira).
import { ApiError } from '@/lib/api-error';
import type { FunnelView } from '@/lib/agents/funnel-types';

export type FunnelFinder = (workspaceId: string, funnelId: string) => Promise<Pick<FunnelView, 'id' | 'pecas'> | null>;

/** Funil de outra empresa ou que não existe: 400 (o lead não é gravado). Peça que não é do funil: 400. Sem vínculo, não confere nada. */
export async function assertFunnelLink(find: FunnelFinder, workspaceId: string, funnelId: string | null | undefined, pieceId: string | null | undefined): Promise<void> {
  if (!funnelId) return;
  const funnel = await find(workspaceId, funnelId);
  if (!funnel) throw new ApiError('O funil escolhido não foi encontrado nesta empresa.', 400);
  if (pieceId && !funnel.pecas.some((p) => p.id === pieceId)) throw new ApiError('A peça escolhida não faz parte desse funil.', 400);
}
