// Chamadas da tela Roteiro de vídeo às rotas /api/roteiros. O POST é demorado e responde com keep-alive: o erro vem no
// corpo ({ error }) com status 200.
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { VideoBrief, VideoListItem, VideoView } from './types';

const NETWORK_ERROR = 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.';
const FALLBACK_ERROR = 'O servidor não conseguiu escrever o roteiro.';
const SLOW_ERROR = 'O servidor demorou demais para responder. O roteiro pode ter sido criado: confira a lista em instantes.';

const base = '/api/roteiros';
const scriptUrl = (id: string) => `${base}/${encodeURIComponent(id)}`;

export const listScripts = () => apiJson<{ roteiros: VideoListItem[] }>(base, { cache: 'no-store' }).then((r) => r.roteiros);

export const getScript = (id: string) => apiJson<{ roteiro: VideoView }>(scriptUrl(id), { cache: 'no-store' }).then((r) => r.roteiro);

export const deleteScript = (id: string) => apiJson<{ ok: true }>(scriptUrl(id), jsonRequest('DELETE'));

export async function createScript(briefing: VideoBrief): Promise<VideoView> {
  let res: Response;
  try {
    res = await fetch(base, jsonRequest('POST', briefing));
  } catch {
    throw new Error(NETWORK_ERROR);
  }
  if (!res.ok) throw new Error(await errorFrom(res, FALLBACK_ERROR));
  try {
    return (await readKeepAliveJson<{ roteiro: VideoView }>(res, FALLBACK_ERROR)).roteiro;
  } catch (error) {
    // Corpo cortado no meio (o proxy fechou a conexão depois do 200)
    if (error instanceof SyntaxError) throw new Error(SLOW_ERROR);
    throw error;
  }
}
