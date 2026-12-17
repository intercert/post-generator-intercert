import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { parseOrderId } from '@/lib/agents/orders';
import { orderRepo } from '@/lib/agents/orders-server';

type Context = { params: Promise<{ id: string }> };

/** Um pedido com as tarefas e o rascunho de cada uma. */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const id = parseOrderId((await context.params).id);
    const workspaceId = await currentWorkspaceId();
    const pedido = await orderRepo().detail(workspaceId, id);
    if (!pedido) throw new ApiError('Pedido não encontrado.', 404);
    return NextResponse.json({ pedido });
  });
}
