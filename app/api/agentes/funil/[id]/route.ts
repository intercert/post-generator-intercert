import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { editFunnel, getFunnel } from '@/lib/agents/funnel';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';

type Context = { params: Promise<{ id: string }> };

/** Um funil com as etapas e as peças. De outra empresa (ou que não existe): 404 (INV-3). */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ funil: await getFunnel(lazyFunnelRepo(), workspaceId, (await context.params).id) });
  });
}

/**
 * O dono ajusta o funil: `{ titulo?, pecas?: [{ id, titulo?, tema?, cta?, dia? }] }`. Só campos presentes mudam; texto grande
 * demais é 400 (nada é cortado em silêncio); peça que já virou pedido da agência: 409; funil arquivado: 409. Não aprova nem envia nada (AD-8).
 */
export async function PATCH(req: Request, context: Context) {
  return handle(async () => {
    const body = await jsonBody(req);
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ funil: await editFunnel(lazyFunnelRepo(), workspaceId, (await context.params).id, body) });
  });
}
