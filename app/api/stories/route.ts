import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { listStories } from '@/lib/publishing/story-insights';
import { prismaStoryRepo } from '@/lib/publishing/story-repo';

// Os stories da empresa atual dos últimos 30 dias (ativos e expirados) com os números coletados e a série de coletas.
// Atrás do login (proxy.ts). A resposta não traz token nem o ID da mídia na Meta: só números, datas, motivos e o
// início da legenda.

export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ stories: await listStories(prismaStoryRepo(), workspaceId) });
  });
}
