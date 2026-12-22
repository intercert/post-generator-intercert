// Repositório da configuração de anúncios sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { AdsConfigRepo } from '@/lib/ads/config';

const select = { adAccountId: true, pixelId: true } as const;

export function prismaAdsConfigRepo(): AdsConfigRepo {
  const prisma = getPrisma();
  return {
    async find(workspaceId) {
      return prisma.adsConfig.findUnique({ where: { workspaceId }, select });
    },
    async save(workspaceId, config) {
      return prisma.adsConfig.upsert({ where: { workspaceId }, update: config, create: { workspaceId, ...config }, select });
    }
  };
}
