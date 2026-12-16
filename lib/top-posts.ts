// Os posts de maior alcance de um período, para a faixa "O que mais alcançou" da Visão geral. Função pura, sem imports
// de servidor. Só entra quem tem alcance de verdade (nulo é "sem números", nunca vira zero).
import { addDays, PERIOD_DAYS, type PeriodId, type TopPostView } from '@/lib/account-view';
import { cardOfMedia, POST_KIND_LABELS, type MediaPostView } from '@/lib/publishing/media-view';

export const TOP_POSTS_COUNT = 4;

/**
 * Os `TOP_POSTS_COUNT` posts publicados nos últimos dias do período (o período termina ontem, como a Visão geral)
 * com maior alcance. `today` é YYYY-MM-DD no fuso de São Paulo.
 */
export function topPostsFromMedia(posts: readonly MediaPostView[], period: PeriodId, today: string): TopPostView[] {
  const days = PERIOD_DAYS[period];
  const start = new Date(`${addDays(today, -days)}T00:00:00-03:00`).getTime();
  const end = new Date(`${today}T00:00:00-03:00`).getTime();
  return posts
    .map((post, index) => ({ card: cardOfMedia(post, index), at: new Date(post.publishedAt).getTime() }))
    .filter(({ card, at }) => at >= start && at < end && card.reach !== null && card.reach > 0)
    .sort((a, b) => (b.card.reach as number) - (a.card.reach as number))
    .slice(0, TOP_POSTS_COUNT)
    .map(({ card }) => ({ id: card.id, title: card.title, date: card.date, kind: POST_KIND_LABELS[card.kind], reach: card.reach as number }));
}
