import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { strategyRepo } from '@/lib/strategy/server';

type Context = { params: Promise<{ id: string }> };

const notFound = () => new ApiError('Estratégia não encontrada.', 404);

/** Uma estratégia completa. De outra empresa (ou que não existe): 404. */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const estrategia = await strategyRepo().find(workspaceId, (await context.params).id);
    if (!estrategia) throw notFound();
    return NextResponse.json({ estrategia });
  });
}

export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    if (!(await strategyRepo().remove(workspaceId, (await context.params).id))) throw notFound();
    return NextResponse.json({ ok: true });
  });
}
