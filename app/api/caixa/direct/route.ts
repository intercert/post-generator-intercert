import { NextResponse, connection } from 'next/server';
import { handle } from '@/lib/db';
import { caixaContext } from '@/lib/inbox-social/server';
import { listConversations } from '@/lib/inbox-social/service';

/** As conversas recentes do Direct, lidas na Meta na hora. */
export async function GET() {
  await connection();
  return handle(async () => NextResponse.json(await listConversations(await caixaContext())));
}
