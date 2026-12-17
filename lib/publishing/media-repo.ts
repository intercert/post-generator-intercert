// Repositório das mídias da conta e das coletas de números sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { ListedMediaInsight, ListedMediaRow, MediaListRepo, MediaRepo } from '@/lib/publishing/media-insights';
import type { MediaTipo, MediaValues } from '@/lib/publishing/media-types';

/** Mídias por transação e prazo dela: a rede até o banco é lenta para dezenas de gravações seguidas. */
const UPSERT_CHUNK = 25;
const UPSERT_TIMEOUT_MS = 30_000;

const insightSelect = {
  collectedAt: true,
  ok: true,
  motivo: true,
  reach: true,
  views: true,
  likes: true,
  comments: true,
  saved: true,
  shares: true,
  totalInteractions: true,
  profileVisits: true,
  follows: true,
  avgWatchTime: true,
  totalWatchTime: true,
  skipRate: true
} as const;

type InsightRow = {
  collectedAt: Date;
  ok: boolean;
  motivo: string | null;
  reach: number | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  saved: number | null;
  shares: number | null;
  totalInteractions: number | null;
  profileVisits: number | null;
  follows: number | null;
  avgWatchTime: number | null;
  totalWatchTime: number | null;
  skipRate: number | null;
};

function valuesOf(row: InsightRow): MediaValues {
  return {
    reach: row.reach,
    views: row.views,
    likes: row.likes,
    comments: row.comments,
    saved: row.saved,
    shares: row.shares,
    totalInteractions: row.totalInteractions,
    profileVisits: row.profileVisits,
    follows: row.follows,
    avgWatchTime: row.avgWatchTime,
    totalWatchTime: row.totalWatchTime,
    skipRate: row.skipRate
  };
}

const insightOf = (row: InsightRow): ListedMediaInsight => ({
  collectedAt: row.collectedAt,
  ok: row.ok,
  motivo: row.motivo,
  valores: row.ok ? valuesOf(row) : null
});

export function prismaMediaRepo(): MediaRepo & MediaListRepo {
  const prisma = getPrisma();
  return {
    async workspacesWithAccount() {
      const rows = await prisma.instagramAccount.findMany({ select: { workspaceId: true }, distinct: ['workspaceId'] });
      return rows.map((r) => r.workspaceId);
    },

    async findPublications(workspaceId, mediaIds) {
      if (mediaIds.length === 0) return new Map();
      const rows = await prisma.publication.findMany({
        where: { workspaceId, estado: 'publicada', mediaId: { in: mediaIds } },
        orderBy: { publishedAt: 'desc' },
        select: { id: true, mediaId: true }
      });
      const found = new Map<string, string>();
      for (const row of rows) if (row.mediaId && !found.has(row.mediaId)) found.set(row.mediaId, row.id);
      return found;
    },

    async upsertMany(workspaceId, igUserId, items, seenAt) {
      if (items.length === 0) return;
      // Em blocos e com prazo maior: 200 gravações pela rede estouram os 5 s da transação padrão (P2028)
      for (let i = 0; i < items.length; i += UPSERT_CHUNK) {
        await prisma.$transaction(
          items.slice(i, i + UPSERT_CHUNK).map((m) => {
            const fields = {
              igUserId,
              mediaType: m.mediaType,
              tipo: m.tipo,
              permalink: m.permalink,
              thumbnailUrl: m.thumbnailUrl,
              legenda: m.legenda,
              publishedAt: m.publishedAt,
              likeCount: m.likeCount ?? null,
              commentCount: m.commentCount ?? null,
              lastSeenAt: seenAt
            };
            return prisma.instagramMedia.upsert({
              where: { workspaceId_mediaId: { workspaceId, mediaId: m.mediaId } },
              create: { workspaceId, mediaId: m.mediaId, publicationId: m.publicationId, ...fields },
              // O vínculo só entra quando achamos a publicação; nunca é apagado
              update: { ...fields, ...(m.publicationId ? { publicationId: m.publicationId } : {}) }
            });
          }),
          { timeout: UPSERT_TIMEOUT_MS, maxWait: UPSERT_TIMEOUT_MS }
        );
      }
    },

    async candidates(workspaceId, since, limit) {
      const rows = await prisma.instagramMedia.findMany({
        where: { workspaceId, publishedAt: { gte: since } },
        orderBy: { publishedAt: 'desc' },
        take: limit,
        select: {
          id: true,
          workspaceId: true,
          igUserId: true,
          mediaId: true,
          tipo: true,
          publishedAt: true,
          insights: { orderBy: { collectedAt: 'desc' }, take: 1, select: { collectedAt: true } }
        }
      });
      return rows.map((r) => ({
        id: r.id,
        workspaceId: r.workspaceId,
        igUserId: r.igUserId,
        mediaId: r.mediaId,
        tipo: r.tipo as MediaTipo,
        publishedAt: r.publishedAt,
        lastAttemptAt: r.insights[0]?.collectedAt ?? null
      }));
    },

    async record(insight) {
      const v = insight.valores;
      await prisma.mediaInsight.create({
        data: {
          workspaceId: insight.workspaceId,
          mediaRowId: insight.mediaRowId,
          collectedAt: insight.collectedAt,
          ok: insight.ok,
          motivo: insight.motivo,
          reach: v?.reach ?? null,
          views: v?.views ?? null,
          likes: v?.likes ?? null,
          comments: v?.comments ?? null,
          saved: v?.saved ?? null,
          shares: v?.shares ?? null,
          totalInteractions: v?.totalInteractions ?? null,
          profileVisits: v?.profileVisits ?? null,
          follows: v?.follows ?? null,
          avgWatchTime: v?.avgWatchTime ?? null,
          totalWatchTime: v?.totalWatchTime ?? null,
          skipRate: v?.skipRate ?? null
        }
      });
    },

    async list(workspaceId, limit): Promise<ListedMediaRow[]> {
      const media = await prisma.instagramMedia.findMany({
        where: { workspaceId },
        orderBy: { publishedAt: 'desc' },
        take: limit,
        select: { id: true, tipo: true, publishedAt: true, legenda: true, permalink: true, thumbnailUrl: true, publicationId: true, likeCount: true, commentCount: true }
      });
      if (media.length === 0) return [];
      const insights = await prisma.mediaInsight.findMany({
        where: { workspaceId, mediaRowId: { in: media.map((m) => m.id) } },
        orderBy: { collectedAt: 'asc' },
        select: { mediaRowId: true, ...insightSelect }
      });
      const byMedia = new Map<string, typeof insights>();
      for (const row of insights) byMedia.set(row.mediaRowId, [...(byMedia.get(row.mediaRowId) ?? []), row]);
      return media.map((m) => {
        const rows = byMedia.get(m.id) ?? [];
        const good = rows.filter((r) => r.ok);
        const lastOk = good[good.length - 1];
        const last = rows[rows.length - 1];
        return {
          ...m,
          tipo: m.tipo as MediaTipo,
          lastOk: lastOk ? insightOf(lastOk) : null,
          lastAttempt: last ? insightOf(last) : null,
          serie: good.map((r) => ({ collectedAt: r.collectedAt, reach: r.reach, totalInteractions: r.totalInteractions }))
        };
      });
    }
  };
}
