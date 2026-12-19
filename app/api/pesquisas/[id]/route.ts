import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { researchRepo } from '@/lib/research/server';

type Context = { params: Promise<{ id: string }> };

const notFound = () => new ApiError('Pesquisa não encontrada.', 404);

/** Uma pesquisa completa. De outra empresa (ou que não existe): 404. */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const pesquisa = await researchRepo().find(workspaceId, (await context.params).id);
    if (!pesquisa) throw notFound();
    return NextResponse.json({ pesquisa });
  });
}

export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    if (!(await researchRepo().remove(workspaceId, (await context.params).id))) throw notFound();
    return NextResponse.json({ ok: true });
  });
}
