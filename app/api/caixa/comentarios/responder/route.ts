import { NextResponse } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { handle } from '@/lib/db';
import { caixaContext } from '@/lib/inbox-social/server';
import { replyComment } from '@/lib/inbox-social/service';

/** Publica a resposta que o dono revisou: `{ id, texto }`. Só acontece por clique. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    await replyComment(await caixaContext(), body);
    return NextResponse.json({ ok: true });
  });
}
