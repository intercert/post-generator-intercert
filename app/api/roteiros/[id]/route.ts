import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { videoRepo } from '@/lib/video/server';

type Context = { params: Promise<{ id: string }> };

const notFound = () => new ApiError('Roteiro não encontrado.', 404);

/** Um roteiro completo. De outra empresa (ou que não existe): 404. */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const roteiro = await videoRepo().find(workspaceId, (await context.params).id);
    if (!roteiro) throw notFound();
    return NextResponse.json({ roteiro });
  });
}

export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    if (!(await videoRepo().remove(workspaceId, (await context.params).id))) throw notFound();
    return NextResponse.json({ ok: true });
  });
}
