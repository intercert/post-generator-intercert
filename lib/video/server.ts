// O que as rotas de roteiro usam no servidor (os testes das rotas simulam este módulo).
export { loadFunnelContext as loadVideoContext, funnelProvider as videoProvider } from '@/lib/agents/funnel-server';
export { prismaVideoRepo as videoRepo } from '@/lib/video/repo';
