import { NextResponse, connection } from 'next/server';
import { jsonBody } from '@/lib/api-error';
import { cancelLink } from '@/lib/agents/client-approval';
import { approvalDeps } from '@/lib/agents/client-approval-repo';
import { currentWorkspaceId, handle } from '@/lib/db';

/** Cancela o link ativo do item (`{ taskId }` ou `{ date, slot }`); o endereço deixa de abrir na hora. Nada mais muda. */
export async function POST(req: Request) {
  await connection();
  return handle(async () => {
    const body = await jsonBody(req);
    const workspaceId = await currentWorkspaceId();
    const cancelados = await cancelLink(approvalDeps(), workspaceId, body);
    return NextResponse.json({ cancelados }, { headers: { 'Cache-Control': 'private, no-store' } });
  });
}
