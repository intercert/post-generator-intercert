import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaInsightRepo } from '@/lib/publishing/insight-repo';
import { listInsights } from '@/lib/publishing/insights';

// Os posts publicados da empresa atual com os últimos números coletados. Atrás do login (proxy.ts). A resposta não traz
// token, ID da mídia nem imagem: só números, datas, o motivo da última falha e o início da legenda.

export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ posts: await listInsights(prismaInsightRepo(), workspaceId) });
  });
}
