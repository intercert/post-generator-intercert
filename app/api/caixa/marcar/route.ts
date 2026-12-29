import { NextResponse } from 'next/server';
import { ApiError, jsonBody } from '@/lib/api-error';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaMarkRepo } from '@/lib/inbox-social/repo';
import { CAIXA_KINDS } from '@/lib/inbox-social/types';

/** Marca (ou desmarca) um item como "não precisa responder": `{ tipo, chave, marcado }`. Não fala com a Meta. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    const tipo = CAIXA_KINDS.find((k) => k === body.tipo);
    const chave = typeof body.chave === 'string' ? body.chave : '';
    if (!tipo || !chave || chave.length > 1000) throw new ApiError('O item a marcar é inválido.', 400);
    await prismaMarkRepo().set(await currentWorkspaceId(), tipo, chave, body.marcado === true);
    return NextResponse.json({ ok: true });
  });
}
