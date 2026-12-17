// O pedido à rota do Revisor de marca. Sem React: o gancho da tela só liga o estado.
import { errorFrom, readKeepAliveJson } from '@/lib/api-client';
import type { BrandReview, ReviewPost } from '@/lib/agents/brand-review-types';
import { parseReviewResponse } from './review-view';

const FALLBACK = 'Não foi possível revisar o texto agora.';

/** Pede o parecer do post. A rota responde 200 na hora e manda espaços até terminar, então o erro vem no corpo. */
export async function requestReview(post: ReviewPost, signal?: AbortSignal): Promise<BrandReview> {
  const res = await fetch('/api/agentes/revisor-marca', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ post }),
    signal
  });
  if (!res.ok) throw new Error(await errorFrom(res, FALLBACK));
  return parseReviewResponse(await readKeepAliveJson<unknown>(res, FALLBACK));
}
