// O que as rotas de pesquisa usam no servidor (os testes das rotas simulam este módulo).
export { loadFunnelContext as loadResearchContext, funnelProvider as researchProvider } from '@/lib/agents/funnel-server';
export { prismaResearchRepo as researchRepo } from '@/lib/research/repo';
export { searchWeb as researchSearch } from '@/lib/research/search';
