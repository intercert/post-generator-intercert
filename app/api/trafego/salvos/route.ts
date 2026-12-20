import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { orMissing } from '@/lib/saved/missing-table';
import { trafficRepo } from '@/lib/saved/server';

/** Os planos de tráfego salvos da empresa. */
export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    const planos = await orMissing(() => trafficRepo().list(workspaceId), null);
    return NextResponse.json({ planos: planos ?? [], disponivel: planos !== null });
  });
}
