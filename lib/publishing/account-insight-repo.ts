// Repositório dos números da conta do Instagram sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { AccountInsightRepo } from '@/lib/publishing/account-insights';
import type { AccountReadRepo } from '@/lib/publishing/account-read';
import type { AgeGenderCount, AudienceRow, DailyRow, NamedCount, OnlineDay } from '@/lib/publishing/account-insights-types';

const json = (value: unknown): string | null => (value === null || value === undefined ? null : JSON.stringify(value));

/** JSON gravado pelo painel; texto quebrado vira "sem dado" em vez de derrubar a tela. */
function parse<T>(text: string | null): T | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function prismaAccountInsightRepo(): AccountInsightRepo & AccountReadRepo {
  const prisma = getPrisma();
  return {
    async workspaces(workspaceId) {
      const rows = await prisma.instagramAccount.findMany({ where: workspaceId ? { workspaceId } : {}, select: { workspaceId: true } });
      return [...new Set(rows.map((r) => r.workspaceId))];
    },

    async lastDays(workspaceId, igUserId, days) {
      const rows = await prisma.accountInsightDaily.findMany({
        where: { workspaceId, igUserId, day: { in: days } },
        orderBy: { collectedAt: 'desc' },
        distinct: ['day'],
        select: { day: true, collectedAt: true, provisional: true }
      });
      return new Map(rows.map((r) => [r.day, { collectedAt: r.collectedAt, provisional: r.provisional }]));
    },

    async recordDay(row) {
      await prisma.accountInsightDaily.create({ data: row });
    },

    async lastAudienceAt(workspaceId, igUserId) {
      const row = await prisma.audienceSnapshot.findFirst({ where: { workspaceId, igUserId }, orderBy: { collectedAt: 'desc' }, select: { collectedAt: true } });
      return row?.collectedAt ?? null;
    },

    async recordAudience(row) {
      await prisma.audienceSnapshot.create({
        data: {
          workspaceId: row.workspaceId,
          igUserId: row.igUserId,
          collectedAt: row.collectedAt,
          followersCount: row.followersCount,
          ageGenderJson: json(row.ageGender),
          citiesJson: json(row.cities),
          countriesJson: json(row.countries),
          engagedJson: json(row.engaged),
          onlineJson: json(row.online),
          motivo: row.motivo
        }
      });
    },

    async dailyRows(workspaceId, igUserId, fromDay, toDay): Promise<DailyRow[]> {
      // A última linha de cada dia: as anteriores ficam no histórico e não entram na tela
      return prisma.accountInsightDaily.findMany({
        where: { workspaceId, igUserId, day: { gte: fromDay, lte: toDay } },
        orderBy: { collectedAt: 'desc' },
        distinct: ['day'],
        select: {
          day: true,
          collectedAt: true,
          provisional: true,
          followersCount: true,
          newFollowers: true,
          reach: true,
          views: true,
          profileViews: true,
          accountsEngaged: true,
          totalInteractions: true,
          profileLinksTaps: true,
          motivo: true
        }
      });
    },

    async latestAudience(workspaceId, igUserId): Promise<AudienceRow | null> {
      const row = await prisma.audienceSnapshot.findFirst({ where: { workspaceId, igUserId }, orderBy: { collectedAt: 'desc' } });
      if (!row) return null;
      return {
        collectedAt: row.collectedAt,
        motivo: row.motivo,
        followersCount: row.followersCount,
        ageGender: parse<AgeGenderCount[]>(row.ageGenderJson),
        cities: parse<NamedCount[]>(row.citiesJson),
        countries: parse<NamedCount[]>(row.countriesJson),
        engaged: parse<AgeGenderCount[]>(row.engagedJson),
        online: parse<OnlineDay[]>(row.onlineJson)
      };
    }
  };
}
