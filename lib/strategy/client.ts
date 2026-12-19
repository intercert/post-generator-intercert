// Chamadas da tela Estratégia comercial às rotas /api/estrategias, como o contrato de ./types. O POST é demorado e
// responde com keep-alive: o erro vem no corpo ({ error }) com status 200.
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { StrategyBrief, StrategyListItem, StrategyView } from './types';

const NETWORK_ERROR = 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.';
const FALLBACK_ERROR = 'O servidor não conseguiu montar a estratégia.';
const SLOW_ERROR = 'O servidor demorou demais para responder. A estratégia pode ter sido criada: confira a lista em instantes.';

const base = '/api/estrategias';
const strategyUrl = (id: string) => `${base}/${encodeURIComponent(id)}`;

export const listStrategies = () => apiJson<{ estrategias: StrategyListItem[] }>(base, { cache: 'no-store' }).then((r) => r.estrategias);

export const getStrategy = (id: string) => apiJson<{ estrategia: StrategyView }>(strategyUrl(id), { cache: 'no-store' }).then((r) => r.estrategia);

export const deleteStrategy = (id: string) => apiJson<{ ok: true }>(strategyUrl(id), jsonRequest('DELETE'));

export async function createStrategy(briefing: StrategyBrief): Promise<StrategyView> {
  let res: Response;
  try {
    res = await fetch(base, jsonRequest('POST', briefing));
  } catch {
    throw new Error(NETWORK_ERROR);
  }
  if (!res.ok) throw new Error(await errorFrom(res, FALLBACK_ERROR));
  try {
    return (await readKeepAliveJson<{ estrategia: StrategyView }>(res, FALLBACK_ERROR)).estrategia;
  } catch (error) {
    // Corpo cortado no meio (o proxy fechou a conexão depois do 200)
    if (error instanceof SyntaxError) throw new Error(SLOW_ERROR);
    throw error;
  }
}
