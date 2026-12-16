// Repositório dos stories e das coletas sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { ListedStoryCollection, StoryListRepo, StoryRepo } from '@/lib/publishing/story-insights';
import { emptyStoryValues, type StoryValues } from '@/lib/publishing/stories-view';

type InsightRow = {
  collectedAt: Date;
  ok: boolean;
  motivo: string | null;
  reach: number | null;
  views: number | null;
  replies: number | null;
  shares: number | null;
  follows: number | null;
  profileVisits: number | null;
  totalInteractions: number | null;
  tapsForward: number | null;
  tapsBack: number | null;
  exits: number | null;
  nextStory: number | null;
};

const insightSelect = {
  collectedAt: true,
  ok: true,
  motivo: true,
  reach: true,
  views: true,
  replies: true,
  shares: true,
  follows: true,
  profileVisits: true,
  totalInteractions: true,
  tapsForward: true,
  tapsBack: true,
  exits: true,
  nextStory: true
} as const;

function collectionOf(row: InsightRow): ListedStoryCollection {
  const valores: StoryValues | null = row.ok
    ? { ...emptyStoryValues(), reach: row.reach, views: row.views, replies: row.replies, shares: row.shares, follows: row.follows, profileVisits: row.profileVisits, totalInteractions: row.totalInteractions, tapsForward: row.tapsForward, tapsBack: row.tapsBack, exits: row.exits, nextStory: row.nextStory }
    : null;
  return { collectedAt: row.collectedAt, ok: row.ok, motivo: row.motivo, valores };
}

export function prismaStoryRepo(): StoryRepo & StoryListRepo {
  const prisma = getPrisma();
  return {
    async workspaces() {
      const rows = await prisma.instagramAccount.findMany({ distinct: ['workspaceId'], select: { workspaceId: true } });
      return rows.map((r) => r.workspaceId);
    },

    async saveStory(story) {
      const common = {
        igUserId: story.igUserId,
        tipo: story.tipo,
        permalink: story.permalink,
        miniatura: story.miniatura,
        legenda: story.legenda,
        publicadoEm: story.publicadoEm,
        expiraEm: story.expiraEm,
        ultimaVezVistoEm: story.seenAt,
        expirado: false
      };
      const saved = await prisma.instagramStory.upsert({
        where: { workspaceId_mediaId: { workspaceId: story.workspaceId, mediaId: story.mediaId } },
        create: { workspaceId: story.workspaceId, mediaId: story.mediaId, primeiraVezVistoEm: story.seenAt, ...common },
        update: common,
        select: { id: true, mediaId: true, expiraEm: true, insights: { orderBy: { collectedAt: 'desc' }, take: 1, select: { collectedAt: true } } }
      });
      return { id: saved.id, mediaId: saved.mediaId, expiraEm: saved.expiraEm, lastAttemptAt: saved.insights[0]?.collectedAt ?? null };
    },

    async markExpired(workspaceId, activeMediaIds) {
      const result = await prisma.instagramStory.updateMany({
        where: { workspaceId, expirado: false, mediaId: { notIn: [...activeMediaIds] } },
        data: { expirado: true }
      });
      return result.count;
    },

    async record(insight) {
      const v = insight.valores;
      await prisma.storyInsight.create({
        data: {
          workspaceId: insight.workspaceId,
          storyId: insight.storyId,
          collectedAt: insight.collectedAt,
          ok: insight.ok,
          motivo: insight.motivo,
          reach: v?.reach ?? null,
          views: v?.views ?? null,
          replies: v?.replies ?? null,
          shares: v?.shares ?? null,
          follows: v?.follows ?? null,
          profileVisits: v?.profileVisits ?? null,
          totalInteractions: v?.totalInteractions ?? null,
          tapsForward: v?.tapsForward ?? null,
          tapsBack: v?.tapsBack ?? null,
          exits: v?.exits ?? null,
          nextStory: v?.nextStory ?? null
        }
      });
    },

    async list(workspaceId, since, limit) {
      const rows = await prisma.instagramStory.findMany({
        where: { workspaceId, publicadoEm: { gte: since } },
        orderBy: { publicadoEm: 'desc' },
        take: limit,
        select: {
          id: true,
          tipo: true,
          permalink: true,
          miniatura: true,
          legenda: true,
          publicadoEm: true,
          expiraEm: true,
          expirado: true,
          insights: { orderBy: { collectedAt: 'asc' }, select: insightSelect }
        }
      });
      return rows.map((r) => ({
        id: r.id,
        tipo: r.tipo,
        permalink: r.permalink,
        miniatura: r.miniatura,
        legenda: r.legenda,
        publicadoEm: r.publicadoEm,
        expiraEm: r.expiraEm,
        expirado: r.expirado,
        coletas: r.insights.map(collectionOf)
      }));
    }
  };
}
