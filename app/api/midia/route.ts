import { NextResponse, connection } from 'next/server';
import { currentWorkspaceId, handle } from '@/lib/db';
import { listMedia } from '@/lib/publishing/media-insights';
import { prismaMediaRepo } from '@/lib/publishing/media-repo';

// Os posts e reels da conta da empresa atual com os últimos números e a série de coletas (para o gráfico de evolução).
// Atrás do login (proxy.ts). A resposta não traz token nem o ID da mídia na Meta: só o ID da linha do painel, números,
// datas, o endereço público do post e da miniatura, o motivo da última falha e o início da legenda.

export async function GET() {
  await connection();
  return handle(async () => {
    const workspaceId = await currentWorkspaceId();
    return NextResponse.json({ posts: await listMedia(prismaMediaRepo(), workspaceId) });
  });
}
