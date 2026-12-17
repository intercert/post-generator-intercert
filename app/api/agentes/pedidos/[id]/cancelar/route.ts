import { NextResponse } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { cancelOrder, parseOrderId } from '@/lib/agents/orders';
import { orderRepo } from '@/lib/agents/orders-server';

type Context = { params: Promise<{ id: string }> };

/**
 * Cancela o pedido: o que ainda está na fila é recusado e nada novo começa. O que os agentes já entregaram continua
 * esperando a decisão do dono em Aprovações (cancelar não apaga trabalho feito).
 */
export async function POST(_req: Request, context: Context) {
  return handle(async () => {
    const id = parseOrderId((await context.params).id);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ pedido: await cancelOrder(orderRepo(), workspaceId, id) });
  });
}
