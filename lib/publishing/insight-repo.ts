// Repositório das coletas de insights sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { InsightListRepo, InsightRepo, ListedInsight } from '@/lib/publishing/insights';
import type { InsightValues } from '@/lib/publishing/types';

export function prismaInsightRepo(): InsightRepo & InsightListRepo {
  const prisma = getPrisma();
  return {
    async candidates(since, limit, workspaceId) {
      // Sem o JPEG: só o que a decisão precisa. A última tentativa vem junto, numa só consulta.
      const rows = await prisma.publication.findMany({
        // Story fica de fora: as métricas são outras, coletadas por story-insights.ts
        where: { estado: 'publicada', story: false, publishedAt: { gte: since }, ...(workspaceId ? { workspaceId } : {}) },
        orderBy: { publishedAt: 'desc' },
        take: limit,
        select: {
          id: true,
          workspaceId: true,
          igUserId: true,
          mediaId: true,
          publishedAt: true,
          insights: { orderBy: { collectedAt: 'desc' }, take: 1, select: { collectedAt: true } }
        }
      });
      return rows.flatMap((row) =>
        row.publishedAt
          ? [
              {
                publicationId: row.id,
                workspaceId: row.workspaceId,
                igUserId: row.igUserId,
                mediaId: row.mediaId,
                publishedAt: row.publishedAt,
                lastAttemptAt: row.insights[0]?.collectedAt ?? null
              }
            ]
          : []
      );
    },

    async record(insight) {
      const v = insight.valores;
      await prisma.postInsight.create({
        data: {
          workspaceId: insight.workspaceId,
          publicationId: insight.publicationId,
          collectedAt: insight.collectedAt,
          ok: insight.ok,
          motivo: insight.motivo,
          reach: v?.reach ?? null,
          saved: v?.saved ?? null,
          shares: v?.shares ?? null,
          likes: v?.likes ?? null,
          comments: v?.comments ?? null,
          totalInteractions: v?.total_interactions ?? null
        }
      });
    },

    async list(workspaceId, limit) {
      const posts = await prisma.publication.findMany({
        where: { workspaceId, estado: 'publicada', story: false, publishedAt: { not: null } },
        orderBy: { publishedAt: 'desc' },
        take: limit,
        select: {
          id: true,
          date: true,
          slot: true,
          publishedAt: true,
          legenda: true,
          insights: { orderBy: { collectedAt: 'desc' }, take: 1, select: insightSelect }
        }
      });
      if (posts.length === 0) return [];
      // A última coleta com sucesso de cada post: a mais recente de cada publicação entre as que deram certo
      const good = await prisma.postInsight.findMany({
        where: { workspaceId, ok: true, publicationId: { in: posts.map((p) => p.id) } },
        orderBy: { collectedAt: 'desc' },
        distinct: ['publicationId'],
        select: { publicationId: true, ...insightSelect }
      });
      const goodBy = new Map(good.map((g) => [g.publicationId, insightOf(g)]));
      return posts.flatMap((p) =>
        p.publishedAt
          ? [
              {
                publicationId: p.id,
                date: p.date,
                slot: p.slot,
                publishedAt: p.publishedAt,
                legenda: p.legenda,
                lastOk: goodBy.get(p.id) ?? null,
                lastAttempt: p.insights[0] ? insightOf(p.insights[0]) : null
              }
            ]
          : []
      );
    }
  };
}

const insightSelect = {
  collectedAt: true,
  ok: true,
  motivo: true,
  reach: true,
  saved: true,
  shares: true,
  likes: true,
  comments: true,
  totalInteractions: true
} as const;

type InsightRow = {
  collectedAt: Date;
  ok: boolean;
  motivo: string | null;
  reach: number | null;
  saved: number | null;
  shares: number | null;
  likes: number | null;
  comments: number | null;
  totalInteractions: number | null;
};

function insightOf(row: InsightRow): ListedInsight {
  const valores: InsightValues | null = row.ok
    ? { reach: row.reach, saved: row.saved, shares: row.shares, likes: row.likes, comments: row.comments, total_interactions: row.totalInteractions }
    : null;
  return { collectedAt: row.collectedAt, ok: row.ok, motivo: row.motivo, valores };
}
