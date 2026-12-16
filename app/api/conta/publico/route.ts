import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { prismaAccountInsightRepo } from '@/lib/publishing/account-insight-repo';
import { readAudience } from '@/lib/publishing/account-read';

// Público da conta da empresa do pedido (a leitura semanal mais recente). Nenhuma resposta traz o token.

export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json(await readAudience({ repo: prismaAccountInsightRepo(), accounts: prismaAccountRepo(), workspaceId }));
  });
}
