// O que as rotas de estratégia usam no servidor (os testes das rotas simulam este módulo).
export { loadFunnelContext as loadStrategyContext, funnelProvider as strategyProvider } from '@/lib/agents/funnel-server';
export { prismaStrategyRepo as strategyRepo } from '@/lib/strategy/repo';
