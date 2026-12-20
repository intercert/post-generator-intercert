import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { trafficRepo } from '@/lib/saved/server';

type Context = { params: Promise<{ id: string }> };

const notFound = () => new ApiError('Plano não encontrado.', 404);

export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const plano = await trafficRepo().find(workspaceId, (await context.params).id);
    if (!plano) throw notFound();
    return NextResponse.json({ plano });
  });
}

export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    if (!(await trafficRepo().remove(workspaceId, (await context.params).id))) throw notFound();
    return NextResponse.json({ ok: true });
  });
}
