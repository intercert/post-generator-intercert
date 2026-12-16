// A lista de insights como a tela a recebe, e as regras puras de mostrá-la: ordenar, taxa de interação, "provisório"
// e como escrever um número. Sem imports de servidor: este arquivo vai para o navegador.
import { INSIGHT_METRICS, type InsightMetric } from '@/lib/publishing/constants';
import type { InsightValues } from '@/lib/publishing/types';

/** Um post publicado e o que se sabe dos números dele. Nunca leva token, ID da mídia nem imagem. */
export interface InsightPostView {
  publicationId: string;
  date: string;
  slot: number;
  publishedAt: string;
  /** Início da legenda, para reconhecer o post. */
  legenda: string;
  /** Última coleta com sucesso; nula se ainda não houve. */
  ultima: { collectedAt: string; valores: InsightValues; aviso: string | null } | null;
  /** Última tentativa de coletar, com sucesso ou não; a tela mostra o motivo se falhou. */
  tentativa: { collectedAt: string; ok: boolean; motivo: string | null } | null;
}

/** Resumo do botão "Atualizar insights" (mesmas contagens do job). */
export interface RefreshSummary {
  coletadas: number;
  falhas: number;
  puladas: number;
  adiadas: number;
}

export type SortKey = 'publishedAt' | 'collectedAt' | 'rate' | InsightMetric;
export type SortDir = 'asc' | 'desc';

/** Menos que isto desde a publicação: a Meta ainda pode mudar os números (E03-REQ-13). */
export const PROVISIONAL_MS = 48 * 60 * 60 * 1000;

/** Interações ÷ alcance, em %. Nulo se falta um dos dois ou o alcance é 0. */
export function interactionRate(values: InsightValues | null | undefined): number | null {
  const reach = values?.reach;
  const inter = values?.total_interactions;
  if (reach == null || inter == null || reach <= 0) return null;
  return (inter / reach) * 100;
}

export function isProvisional(publishedAt: string, nowMs: number): boolean {
  return nowMs - new Date(publishedAt).getTime() < PROVISIONAL_MS;
}

function valueOf(post: InsightPostView, key: SortKey): number | null {
  if (key === 'publishedAt') return new Date(post.publishedAt).getTime();
  if (key === 'collectedAt') return post.ultima ? new Date(post.ultima.collectedAt).getTime() : null;
  if (key === 'rate') return interactionRate(post.ultima?.valores);
  return post.ultima?.valores[key] ?? null;
}

/** Ordena sem mexer na lista original. Posts sem o número ficam sempre no fim, em qualquer direção. */
export function sortPosts(posts: readonly InsightPostView[], key: SortKey, dir: SortDir): InsightPostView[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...posts].sort((a, b) => {
    const va = valueOf(a, key);
    const vb = valueOf(b, key);
    if (va === null && vb === null) return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    if (va === null) return 1;
    if (vb === null) return -1;
    if (va !== vb) return (va - vb) * sign;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });
}

/** Número inteiro para a tela. "—" quando a Meta não devolveu (nulo); zero verdadeiro é "0". */
export function formatCount(value: number | null | undefined): string {
  return value == null ? '—' : value.toLocaleString('pt-BR');
}

export function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${rate.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** Resumo do botão em português, sem esconder as falhas. */
export function describeRefresh(s: RefreshSummary): string {
  const parts: string[] = [];
  if (s.coletadas) parts.push(`${s.coletadas} ${s.coletadas === 1 ? 'post atualizado' : 'posts atualizados'}`);
  if (s.falhas) parts.push(`${s.falhas} ${s.falhas === 1 ? 'falhou' : 'falharam'} (o motivo está na linha do post)`);
  if (s.puladas) parts.push(`${s.puladas} já ${s.puladas === 1 ? 'estava atualizado' : 'estavam atualizados'}`);
  if (s.adiadas) parts.push(`${s.adiadas} ${s.adiadas === 1 ? 'ficou' : 'ficaram'} para o próximo clique`);
  return parts.length ? `${parts.join('; ')}.` : 'Nenhum post publicado para atualizar.';
}

export const METRIC_KEYS: readonly InsightMetric[] = INSIGHT_METRICS;

// ---------- Tela Posts: filtrar pela situação dos números e a frase de abertura ----------

export const POST_FILTERS = ['todos', 'com-numeros', 'sem-numeros', 'provisorios', 'com-falha'] as const;
export type PostFilter = (typeof POST_FILTERS)[number];

export const POST_FILTER_LABELS: Record<PostFilter, string> = {
  todos: 'Todos',
  'com-numeros': 'Com números',
  'sem-numeros': 'Sem números',
  provisorios: 'Provisórios',
  'com-falha': 'Com falha'
};

/** Falhou na última tentativa de coletar os números deste post. */
export function hasFailed(post: InsightPostView): boolean {
  return post.tentativa !== null && !post.tentativa.ok;
}

export function matchesFilter(post: InsightPostView, filter: PostFilter, nowMs: number): boolean {
  switch (filter) {
    case 'com-numeros':
      return post.ultima !== null;
    case 'sem-numeros':
      return post.ultima === null;
    case 'provisorios':
      return isProvisional(post.publishedAt, nowMs);
    case 'com-falha':
      return hasFailed(post);
    default:
      return true;
  }
}

/** Filtra sem mexer na lista original; usa só o que já foi coletado, nunca chama a Meta. */
export function filterPosts(posts: readonly InsightPostView[], filter: PostFilter, nowMs: number): InsightPostView[] {
  return posts.filter((post) => matchesFilter(post, filter, nowMs));
}

/** Número para a tela: "sem dado" quando a Meta não devolveu (nulo), e "0" só quando o zero é verdadeiro. */
export function countOrNoData(value: number | null | undefined): string {
  return value == null ? 'sem dado' : value.toLocaleString('pt-BR');
}

export interface OpeningSentence {
  /** Parte em destaque da frase (cor de realce). */
  highlight: string;
  /** Resto da frase. */
  rest: string;
}

/** Frase que abre a tela. Só afirma o que os números mostram; sem números, diz isso. */
export function openingSentence(posts: readonly InsightPostView[]): OpeningSentence {
  const total = posts.length;
  if (total === 0) return { highlight: 'Nenhum post publicado ainda.', rest: ' Quando você publicar, os números aparecem aqui.' };
  const counted = posts.filter((p) => p.ultima?.valores.reach != null);
  const noun = total === 1 ? 'post publicado' : 'posts publicados';
  if (counted.length === 0) {
    return { highlight: `${total} ${noun}.`, rest: ' Os números ainda não foram coletados.' };
  }
  const best = [...counted].sort((a, b) => (b.ultima?.valores.reach ?? 0) - (a.ultima?.valores.reach ?? 0))[0];
  const reach = best.ultima?.valores.reach ?? 0;
  const day = best.date.split('-').reverse().join('/');
  return {
    highlight: `${total} ${noun}.`,
    rest: ` O de maior alcance (${day}) chegou a ${reach.toLocaleString('pt-BR')} ${reach === 1 ? 'pessoa' : 'pessoas'}.`
  };
}
