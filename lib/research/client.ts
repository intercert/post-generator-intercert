// Chamadas da tela Pesquisa de mercado às rotas /api/pesquisas. O POST é demorado e responde com keep-alive: o erro vem
// no corpo ({ error }) com status 200.
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { ResearchListItem, ResearchRequest, ResearchView } from './types';

const NETWORK_ERROR = 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.';
const FALLBACK_ERROR = 'O servidor não conseguiu fazer a pesquisa.';
const SLOW_ERROR = 'O servidor demorou demais para responder. A pesquisa pode ter sido salva: confira a lista em instantes.';

const base = '/api/pesquisas';
const researchUrl = (id: string) => `${base}/${encodeURIComponent(id)}`;

export const listResearches = () => apiJson<{ pesquisas: ResearchListItem[] }>(base, { cache: 'no-store' }).then((r) => r.pesquisas);

export const getResearch = (id: string) => apiJson<{ pesquisa: ResearchView }>(researchUrl(id), { cache: 'no-store' }).then((r) => r.pesquisa);

export const deleteResearch = (id: string) => apiJson<{ ok: true }>(researchUrl(id), jsonRequest('DELETE'));

export async function createResearch(request: ResearchRequest): Promise<ResearchView> {
  let res: Response;
  try {
    res = await fetch(base, jsonRequest('POST', request));
  } catch {
    throw new Error(NETWORK_ERROR);
  }
  if (!res.ok) throw new Error(await errorFrom(res, FALLBACK_ERROR));
  try {
    return (await readKeepAliveJson<{ pesquisa: ResearchView }>(res, FALLBACK_ERROR)).pesquisa;
  } catch (error) {
    // Corpo cortado no meio (o proxy fechou a conexão depois do 200)
    if (error instanceof SyntaxError) throw new Error(SLOW_ERROR);
    throw error;
  }
}
