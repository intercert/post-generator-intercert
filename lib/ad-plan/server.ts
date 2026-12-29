// O que a rota usa no servidor (os testes simulam este módulo).
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import { ApiError } from '@/lib/api-error';
import { strategyRepo } from '@/lib/strategy/server';
import { briefOfFunnel, briefOfStrategy } from './brief';
import type { AdBrief, AdOrigin } from './types';

export { loadFunnelContext as loadAdContext, funnelProvider as adProvider } from '@/lib/agents/funnel-server';
export { searchWeb as adSearch } from '@/lib/research/search';
export { findAdPlan, saveAnalysis, saveEdit } from './repo';

/** A estratégia ou o funil desta empresa; de outra (ou que não existe): 404. */
export async function loadAdBrief(workspaceId: string, origem: AdOrigin, id: string): Promise<AdBrief> {
  if (origem === 'estrategia') {
    const estrategia = await strategyRepo().find(workspaceId, id);
    if (estrategia) return briefOfStrategy(estrategia);
  } else {
    const funil = await lazyFunnelRepo().find(workspaceId, id);
    if (funil) return briefOfFunnel(funil);
  }
  throw new ApiError(origem === 'estrategia' ? 'Estratégia não encontrada.' : 'Funil não encontrado.', 404);
}
