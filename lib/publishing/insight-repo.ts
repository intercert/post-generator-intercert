// Repositório das coletas de insights sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { InsightRepo } from '@/lib/publishing/insights';

export function prismaInsightRepo(): InsightRepo {
  const prisma = getPrisma();
  return {
    async candidates(since, limit) {
      // Sem o JPEG: só o que a decisão precisa. A última tentativa vem junto, numa só consulta.
      const rows = await prisma.publication.findMany({
        where: { estado: 'publicada', publishedAt: { gte: since } },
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
    }
  };
}
