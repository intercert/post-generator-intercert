// Liga o "Impulsionar" ao banco e à Meta para as rotas. Só use no servidor.
import { prismaAdsConfigRepo } from '@/lib/ads/config-repo';
import { metaAdsProvider } from '@/lib/ads/meta-ads';
import { metaBoostProvider } from '@/lib/boost/meta-boost';
import { prismaBoostRepo } from '@/lib/boost/prisma-repo';
import type { BoostDeps } from '@/lib/boost/service';
import { captureBaseUrl } from '@/lib/capture/owner';
import { prismaCaptureRepo } from '@/lib/capture/repo';
import { currentWorkspaceId } from '@/lib/db';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';

export async function boostDeps(): Promise<BoostDeps> {
  return {
    accounts: prismaAccountRepo(),
    configs: prismaAdsConfigRepo(),
    ads: metaAdsProvider(),
    provider: metaBoostProvider(),
    boosts: prismaBoostRepo(),
    links: await prismaCaptureRepo(),
    baseUrl: captureBaseUrl(),
    workspaceId: await currentWorkspaceId()
  };
}
