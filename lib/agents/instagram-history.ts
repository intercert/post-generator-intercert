// O que o Estrategista enxerga do Instagram: os últimos posts e stories de verdade, com os números que a Meta devolveu.
// Puro. Número que não veio aparece como "?", nunca como zero.
import { POST_KIND_LABELS, POST_KIND_OF_TIPO, titleOf, type MediaPostView } from '@/lib/publishing/media-view';
import type { StoryView } from '@/lib/publishing/stories-view';

export const HISTORY_LIMIT = 30;

export interface InstagramHistory {
  posts: string[];
  stories: string[];
  /** Resumo por formato dos posts lidos. */
  porFormato: string[];
}

const WEEKDAY_HOUR = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', weekday: 'short', hour: '2-digit' });
const when = (iso: string) => WEEKDAY_HOUR.format(new Date(iso));
const n = (value: number | null | undefined) => value ?? '?';
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export function instagramHistory(media: readonly MediaPostView[], stories: readonly StoryView[], limit = HISTORY_LIMIT): InstagramHistory {
  const posts = [...media].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, limit);
  const recentStories = [...stories].sort((a, b) => b.publicadoEm.localeCompare(a.publicadoEm)).slice(0, limit);

  const groups = new Map<string, { total: number; soma: number; comNumero: number }>();
  const lines = posts.map((post) => {
    const formato = POST_KIND_LABELS[POST_KIND_OF_TIPO[post.tipo]];
    const likes = post.ultima?.valores.likes ?? post.contagens?.likes ?? null;
    const comments = post.ultima?.valores.comments ?? post.contagens?.comments ?? null;
    const group = groups.get(formato) ?? { total: 0, soma: 0, comNumero: 0 };
    group.total++;
    if (likes !== null || comments !== null) {
      group.soma += (likes ?? 0) + (comments ?? 0);
      group.comNumero++;
    }
    groups.set(formato, group);
    return `${when(post.publishedAt)} · ${formato}: "${oneLine(titleOf(post.legenda, post.tipo))}" (${n(likes)} curtidas, ${n(comments)} comentários, alcance ${n(post.ultima?.valores.reach)})`;
  });

  return {
    posts: lines,
    stories: recentStories.map(
      (s) => `${when(s.publicadoEm)} · ${s.tipo}${s.legenda ? `: "${oneLine(s.legenda)}"` : ''} (alcance ${n(s.ultima?.valores.reach)}, ${n(s.ultima?.valores.replies)} respostas)`
    ),
    porFormato: [...groups].map(([formato, g]) => `${formato}: ${g.total} posts${g.comNumero ? `, média de ${Math.round(g.soma / g.comNumero)} interações` : ''}`)
  };
}
