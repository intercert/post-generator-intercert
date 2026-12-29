// Chamadas da tela. O POST é demorado (keep-alive): o erro vem no corpo.
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { AdOrigin, AdPlanEdit, AdPlanView } from './types';

const BASE = '/api/plano-anuncios';
const FAIL = 'Não foi possível fazer a análise.';

export const getAdPlan = (origem: AdOrigin, id: string) =>
  apiJson<{ plano: AdPlanView | null }>(`${BASE}?origem=${origem}&id=${encodeURIComponent(id)}`, { cache: 'no-store' }).then((r) => r.plano);

export const editAdPlan = (origem: AdOrigin, id: string, edit: AdPlanEdit) => apiJson<{ plano: AdPlanView }>(BASE, jsonRequest('PATCH', { origem, id, ...edit })).then((r) => r.plano);

export async function analyzeAds(origem: AdOrigin, id: string): Promise<AdPlanView> {
  const res = await fetch(BASE, jsonRequest('POST', { origem, id }));
  if (!res.ok) throw new Error(await errorFrom(res, FAIL));
  return (await readKeepAliveJson<{ plano: AdPlanView }>(res, FAIL)).plano;
}
