import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { artRepo } from '@/lib/saved/server';

type Context = { params: Promise<{ id: string }> };

const notFound = () => new ApiError('Arte não encontrada.', 404);

/** A imagem de uma arte salva. De outra empresa: 404. */
export async function GET(_req: Request, context: Context) {
  await connection();
  return handle(async () => {
    const ws = await currentWorkspaceId();
    const art = await artRepo().image(ws, (await context.params).id);
    if (!art) throw notFound();
    return new Response(new Uint8Array(art.imagem), {
      headers: { 'Content-Type': art.mime, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
    });
  });
}

/** Marca a versão escolhida da camada. */
export async function PATCH(_req: Request, context: Context) {
  return handle(async () => {
    const ws = await currentWorkspaceId();
    if (!(await artRepo().choose(ws, (await context.params).id))) throw notFound();
    return NextResponse.json({ ok: true });
  });
}
