// Os posts de maior destaque de um período, para a faixa "O que mais alcançou" da Visão geral. Função pura, sem imports
// de servidor. Por alcance quando algum post do período tem alcance coletado; senão, por curtidas e comentários da
// listagem da Meta. Nulo é "sem números", nunca vira zero.
import { addDays, PERIOD_DAYS, type PeriodId, type TopPostView } from '@/lib/account-view';
import { cardOfMedia, POST_KIND_LABELS, type MediaPostView } from '@/lib/publishing/media-view';

export const TOP_POSTS_COUNT = 4;

/**
 * Os `TOP_POSTS_COUNT` posts publicados no período (que termina ontem, como a Visão geral) com maior destaque.
 * `today` é YYYY-MM-DD no fuso de São Paulo.
 */
export function topPostsFromMedia(posts: readonly MediaPostView[], period: PeriodId, today: string): TopPostView[] {
  const days = PERIOD_DAYS[period];
  const start = new Date(`${addDays(today, -days)}T00:00:00-03:00`).getTime();
  const end = new Date(`${today}T00:00:00-03:00`).getTime();
  const inPeriod = posts
    .map((post, index) => ({ card: cardOfMedia(post, index), at: new Date(post.publishedAt).getTime() }))
    .filter(({ at }) => at >= start && at < end);

  const byReach = inPeriod.filter(({ card }) => card.reach !== null && card.reach > 0);
  const useReach = byReach.length > 0;
  const ranked = (useReach ? byReach : inPeriod.filter(({ card }) => card.interactions !== null && card.interactions > 0))
    .map(({ card }) => ({ card, value: (useReach ? card.reach : card.interactions) as number }))
    .sort((a, b) => b.value - a.value)
    .slice(0, TOP_POSTS_COUNT);
  return ranked.map(({ card, value }) => ({
    id: card.id,
    title: card.title,
    date: card.date,
    kind: POST_KIND_LABELS[card.kind],
    value,
    metric: useReach ? 'alcance' : 'interações'
  }));
}
