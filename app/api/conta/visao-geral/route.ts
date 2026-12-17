import { NextResponse, connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { isPeriodId } from '@/lib/account-view';
import { currentWorkspaceId, handle } from '@/lib/db';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { prismaAccountInsightRepo } from '@/lib/publishing/account-insight-repo';
import { readOverview } from '@/lib/publishing/account-read';
import { listMedia } from '@/lib/publishing/media-insights';
import { prismaMediaRepo } from '@/lib/publishing/media-repo';
import { saoPauloDay } from '@/lib/publishing/account-insights';
import { buildActivity } from '@/lib/activity-view';
import { topPostsFromMedia } from '@/lib/top-posts';

// Visão geral da conta da empresa do pedido: o período escolhido contra o anterior. Nenhuma resposta traz o token.
// `topPosts` vem das mídias coletadas (tabela de posts); sem elas, fica vazio e a tela esconde o bloco.

export async function GET(req: Request) {
  await connection();
  return handle(async () => {
    const raw = new URL(req.url).searchParams.get('periodo') ?? '30d';
    if (!isPeriodId(raw)) throw new ApiError('Período inválido. Use 7d, 30d ou 90d.', 400);
    const workspaceId = await currentWorkspaceId();
    const media = await listMedia(prismaMediaRepo(), workspaceId);
    const today = saoPauloDay(new Date());
    const topPosts = topPostsFromMedia(media, raw, today);
    const atividade = buildActivity(media, raw, today);
    return NextResponse.json(await readOverview({ repo: prismaAccountInsightRepo(), accounts: prismaAccountRepo(), workspaceId, period: raw, topPosts, atividade }));
  });
}
