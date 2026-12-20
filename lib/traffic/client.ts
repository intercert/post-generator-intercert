// Chamada da tela ao POST /api/trafego: demorado, com keep-alive (o erro vem no corpo com status 200).
import { errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { TrafficBrief, TrafficResult } from './types';

const FALLBACK_ERROR = 'O servidor não conseguiu montar o plano.';

export async function createTrafficPlan(brief: TrafficBrief): Promise<TrafficResult> {
  let res: Response;
  try {
    res = await fetch('/api/trafego', jsonRequest('POST', brief));
  } catch {
    throw new Error('Não foi possível falar com o servidor. Verifique a conexão e tente de novo.');
  }
  if (!res.ok) throw new Error(await errorFrom(res, FALLBACK_ERROR));
  try {
    return await readKeepAliveJson<TrafficResult>(res, FALLBACK_ERROR);
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error('O servidor demorou demais para responder. Tente de novo.');
    throw error;
  }
}
