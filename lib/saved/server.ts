// O que as rotas dos salvos usam no servidor (os testes das rotas simulam este módulo).
export { prismaArtRepo as artRepo } from '@/lib/saved/art-repo';
export { prismaCampaignRepo as campaignRepo } from '@/lib/saved/campaign-repo';
export { prismaTrafficRepo as trafficRepo } from '@/lib/saved/traffic-repo';
export { prismaResearchRepo as researchRepo } from '@/lib/research/repo';
export { prismaStrategyRepo as strategyRepo } from '@/lib/strategy/repo';
export { prismaVideoRepo as videoRepo } from '@/lib/video/repo';
