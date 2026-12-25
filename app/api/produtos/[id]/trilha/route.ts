import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { withKeepAlive } from '@/lib/keepalive';
import { getTrail, runTrailStep } from '@/lib/products/trail';
import { trailDeps } from '@/lib/products/trail-server';

export const maxDuration = 120;

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const { id } = await context.params;
    return NextResponse.json({ trilha: await getTrail(trailDeps(), await currentWorkspaceId(), id) });
  });
}

/** Gera um passo: `{ passo: 'estrategia' | 'funil' }`. Demora, então os erros vêm no corpo (keep-alive). */
export async function POST(req: Request, context: Context) {
  const { id } = await context.params;
  const body = await req.text();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return withKeepAlive(() =>
      handle(async () => NextResponse.json(await runTrailStep(trailDeps(), workspaceId, id, await jsonBody(new Request(req.url, { method: 'POST', body })))))
    );
  });
}
