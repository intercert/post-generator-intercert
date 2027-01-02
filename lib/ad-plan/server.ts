// O que a rota usa no servidor (os testes simulam este módulo).
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import { prismaAdsConfigRepo } from '@/lib/ads/config-repo';
import { metaAdsProvider } from '@/lib/ads/meta-ads';
import { readAdsReport } from '@/lib/ads/report';
import { ApiError } from '@/lib/api-error';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { historyText } from './history';
import { strategyRepo } from '@/lib/strategy/server';
import { briefOfFunnel, briefOfStrategy } from './brief';
import type { AdBrief, AdOrigin } from './types';

export { loadFunnelContext as loadAdContext, funnelProvider as adProvider } from '@/lib/agents/funnel-server';
export { searchWeb as adSearch } from '@/lib/research/search';
export { findAdPlan, saveAnalysis, saveEdit } from './repo';

/** O histórico é um bônus: sem conta, permissão ou resposta da Meta, a análise segue sem ele. */
export async function loadAdHistory(workspaceId: string): Promise<string> {
  try {
    return historyText(await readAdsReport({ accounts: prismaAccountRepo(), configs: prismaAdsConfigRepo(), provider: metaAdsProvider(), workspaceId, periodo: '90d' }));
  } catch {
    return '';
  }
}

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
