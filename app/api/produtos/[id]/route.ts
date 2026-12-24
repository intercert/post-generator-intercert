import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { removeProduct, requireProduct, updateProduct } from '@/lib/products/chat';
import { prismaProductRepo } from '@/lib/products/repo';

type Context = { params: Promise<{ id: string }> };

/** A ficha do produto e a conversa inteira. Produto de outra empresa é 404. */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const { id } = await context.params;
    const workspaceId = await currentWorkspaceId();
    const repo = prismaProductRepo();
    const produto = await requireProduct(repo, workspaceId, id);
    return NextResponse.json({ produto, mensagens: await repo.messages(workspaceId, id) });
  });
}

export async function PATCH(req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    return NextResponse.json({ produto: await updateProduct(prismaProductRepo(), await currentWorkspaceId(), id, await jsonBody(req)) });
  });
}

export async function DELETE(_req: Request, context: Context) {
  return handle(async () => {
    const { id } = await context.params;
    await removeProduct(prismaProductRepo(), await currentWorkspaceId(), id);
    return NextResponse.json({ ok: true });
  });
}
