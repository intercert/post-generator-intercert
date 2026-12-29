import { NextResponse, connection } from 'next/server';
import { handle } from '@/lib/db';
import { caixaContext } from '@/lib/inbox-social/server';
import { listComments } from '@/lib/inbox-social/service';

/** Os comentários dos posts recentes, lidos na Meta na hora. */
export async function GET() {
  await connection();
  return handle(async () => NextResponse.json(await listComments(await caixaContext())));
}
