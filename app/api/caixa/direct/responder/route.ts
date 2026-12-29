import { NextResponse } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { handle } from '@/lib/db';
import { caixaContext } from '@/lib/inbox-social/server';
import { replyConversation } from '@/lib/inbox-social/service';

/** Envia a mensagem que o dono revisou: `{ id, texto }`, dentro da janela de 24 h. Só acontece por clique. */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await jsonBody(req);
    await replyConversation(await caixaContext(), body);
    return NextResponse.json({ ok: true });
  });
}
