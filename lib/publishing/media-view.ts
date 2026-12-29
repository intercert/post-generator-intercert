// Regras de mostrar as mídias da conta na tela Posts: o que a API entrega, o cartão que a tela desenha, filtrar,
// ordenar e as frases. Funções puras, sem imports de servidor: servem ao navegador e aos testes. Nada aqui guarda token.
import type { MediaTipo, MediaValues } from '@/lib/publishing/media-types';

// ---------------------------------------------------------------- o que a API entrega

export interface MediaCollectView {
  collectedAt: string;
  valores: MediaValues;
  /** Aviso de números parciais. */
  aviso: string | null;
}

export interface MediaAttemptView {
  collectedAt: string;
  ok: boolean;
  motivo: string | null;
}

export interface MediaSeriePoint {
  collectedAt: string;
  reach: number | null;
  interactions: number | null;
}

/** Uma mídia como `GET /api/midia` a entrega. O `id` é o da linha do painel, nunca o ID da mídia na Meta. */
export interface MediaPostView {
  id: string;
  tipo: MediaTipo;
  origem: 'painel' | 'instagram';
  publishedAt: string;
  legenda: string;
  permalink: string | null;
  thumbnail: string | null;
  /** Curtidas e comentários da última listagem (valem mesmo sem permissão de insights). */
  contagens?: { likes: number | null; comments: number | null } | null;
  /** Última coleta com números. */
  ultima: MediaCollectView | null;
  /** Última tentativa, com sucesso ou não. */
  tentativa: MediaAttemptView | null;
  /** Coletas com números, da mais antiga à mais nova, para o gráfico de evolução. */
  serie: MediaSeriePoint[];
}

// ---------------------------------------------------------------- o cartão da tela

export type PostKind = 'reel' | 'feed' | 'carrossel';
export type PostFilter = 'todos' | PostKind | 'painel';
export type PostSort = 'alcance' | 'interacoes' | 'recentes';

export const POST_KIND_LABELS: Record<PostKind, string> = { reel: 'Reel', feed: 'Feed', carrossel: 'Carrossel' };
export const POST_SORT_LABELS: Record<PostSort, string> = { alcance: 'Maior alcance', interacoes: 'Mais interações', recentes: 'Mais recentes' };

/**
 * Um post como a grade e a gaveta o desenham, venha do exemplo ou da Meta. Número `null` é "sem números" (a tela nunca
 * mostra zero no lugar); `undefined` num extra é "esta fonte não tem esse número" e a gaveta esconde a linha.
 */
export interface PostCard {
  id: string;
  kind: PostKind;
  title: string;
  /** A legenda inteira; o exemplo não tem. */
  legenda?: string;
  /** "12/12/2026". */
  date: string;
  /** "19h". */
  hour: string;
  /** Instante da publicação, em milissegundos, para ordenar. */
  sortAt: number;
  origin: 'painel' | 'instagram';
  status: 'publicado' | 'agendado';
  /** 1 a 6: o degradê da miniatura quando não há imagem. */
  tone: 1 | 2 | 3 | 4 | 5 | 6;
  thumbnailUrl: string | null;
  permalink: string | null;
  reach: number | null;
  views: number | null;
  interactions: number | null;
  likes: number | null;
  saves: number | null;
  comments?: number | null;
  shares?: number | null;
  profileVisits?: number | null;
  follows?: number | null;
  /** Só de reel: "19s". */
  watchTime: string | null;
  /** Só de reel: porcentagem de quem sai nos primeiros segundos. */
  skipRate: number | null;
  /** Alcance a cada coleta, da mais antiga à mais nova. */
  evolution: number[];
  /** Rótulo do gráfico: "7 dias" no exemplo, "4 coletas" nos dados reais. */
  evolutionLabel: string;
  /** Quando os números foram coletados, em português; nulo no exemplo e nos agendados. */
  collectedAt: string | null;
  /** Aviso ou motivo da última tentativa, para a gaveta. */
  note: string | null;
}

export const POST_KIND_OF_TIPO: Record<MediaTipo, PostKind> = { REELS: 'reel', FEED: 'feed', CAROUSEL: 'carrossel' };

const TITLE_MAX = 60;
const pad = (n: number) => String(n).padStart(2, '0');

/** Só endereços https viram imagem ou link na tela; qualquer outra coisa que a Meta mande é descartada. */
export function httpsOrNull(url: string | null): string | null {
  return url && /^https:\/\//i.test(url) ? url : null;
}

/** Primeira linha da legenda, cortada para caber no cartão. Sem legenda, um nome pelo tipo. */
export function titleOf(legenda: string, tipo: MediaTipo): string {
  const first = legenda.split('\n').find((line) => line.trim())?.trim() ?? '';
  if (!first) return { REELS: 'Reel sem legenda', FEED: 'Post sem legenda', CAROUSEL: 'Carrossel sem legenda' }[tipo];
  return first.length > TITLE_MAX ? `${first.slice(0, TITLE_MAX).trimEnd()}…` : first;
}

/** Tempo em milissegundos como "19s" ou "1min 05s". Meta devolve o tempo médio assistido em ms. */
export function formatWatchTime(ms: number | null): string | null {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return null;
  const total = Math.round(ms / 1000);
  if (total < 60) return `${total}s`;
  return `${Math.floor(total / 60)}min ${pad(total % 60)}s`;
}

/** Data e hora de uma publicação, no fuso de Brasília como o resto do painel, em "12/12/2026" e "19h". */
export function brDateParts(iso: string): { date: string; hour: string } {
  const parts = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('day')}/${get('month')}/${get('year')}`, hour: `${Number(get('hour'))}h` };
}

/** Quando os números foram coletados, para a gaveta: "16/12/2026 às 14h". */
export function collectedLabel(iso: string): string {
  const { date, hour } = brDateParts(iso);
  return `${date} às ${hour}`;
}

/** Converte a mídia da API no cartão da tela. */
export function cardOfMedia(post: MediaPostView, index = 0): PostCard {
  const v = post.ultima?.valores ?? null;
  const { date, hour } = brDateParts(post.publishedAt);
  const failed = post.tentativa && !post.tentativa.ok ? post.tentativa : null;
  const reach = post.serie.map((p) => p.reach).filter((n): n is number => n !== null);
  // Sem a coleta de números, valem as curtidas e comentários da listagem (nunca zero no lugar do que não veio)
  const likes = v?.likes ?? post.contagens?.likes ?? null;
  const comments = v?.comments ?? post.contagens?.comments ?? null;
  const basicInteractions = likes === null && comments === null ? null : (likes ?? 0) + (comments ?? 0);
  return {
    id: post.id,
    kind: POST_KIND_OF_TIPO[post.tipo],
    title: titleOf(post.legenda, post.tipo),
    legenda: post.legenda,
    date,
    hour,
    sortAt: new Date(post.publishedAt).getTime(),
    origin: post.origem,
    status: 'publicado',
    tone: ((index % 4) + 1) as PostCard['tone'],
    thumbnailUrl: httpsOrNull(post.thumbnail),
    permalink: httpsOrNull(post.permalink),
    reach: v?.reach ?? null,
    views: v?.views ?? null,
    interactions: v?.totalInteractions ?? basicInteractions,
    likes,
    saves: v?.saved ?? null,
    comments,
    shares: v?.shares ?? null,
    profileVisits: post.tipo === 'REELS' ? undefined : (v?.profileVisits ?? null),
    follows: post.tipo === 'REELS' ? undefined : (v?.follows ?? null),
    watchTime: formatWatchTime(v?.avgWatchTime ?? null),
    skipRate: v?.skipRate ?? null,
    evolution: reach,
    evolutionLabel: `${reach.length} ${reach.length === 1 ? 'coleta' : 'coletas'}`,
    collectedAt: post.ultima ? collectedLabel(post.ultima.collectedAt) : null,
    note: failed ? `A última tentativa (${collectedLabel(failed.collectedAt)}) não trouxe números: ${failed.motivo ?? 'motivo não informado.'}` : (post.ultima?.aviso ?? null)
  };
}

// ---------------------------------------------------------------- filtrar e ordenar

/** Maior primeiro; sem número vai para o fim (nunca vale como zero). Empate: o mais recente primeiro. */
function byNumber(pick: (p: PostCard) => number | null) {
  return (a: PostCard, b: PostCard) => {
    const x = pick(a);
    const y = pick(b);
    if (x === null && y === null) return b.sortAt - a.sortAt;
    if (x === null) return 1;
    if (y === null) return -1;
    return y - x || b.sortAt - a.sortAt;
  };
}

/** Filtra por tipo ou origem e ordena, sem nova chamada à Meta. Agendados vão por último, do mais próximo ao mais distante. */
export function filterAndSort(posts: readonly PostCard[], filter: PostFilter, sort: PostSort): PostCard[] {
  const kept = posts.filter((p) => (filter === 'todos' ? true : filter === 'painel' ? p.origin === 'painel' : p.kind === filter));
  const published = kept.filter((p) => p.status === 'publicado');
  const scheduled = kept.filter((p) => p.status === 'agendado').sort((a, b) => a.sortAt - b.sortAt);
  const order = sort === 'alcance' ? byNumber((p) => p.reach) : sort === 'interacoes' ? byNumber((p) => p.interactions) : (a: PostCard, b: PostCard) => b.sortAt - a.sortAt;
  return [...published].sort(order).concat(scheduled);
}

export function publishedCards(posts: readonly PostCard[]): PostCard[] {
  return posts.filter((p) => p.status === 'publicado');
}

/** Parte do alcance somado que veio de um tipo, de 0 a 100. Só conta quem tem alcance; sem nenhum, devolve null. */
export function reachShareOf(kind: PostKind, posts: readonly PostCard[]): number | null {
  const withReach = publishedCards(posts).filter((p) => p.reach !== null);
  const total = withReach.reduce((sum, p) => sum + (p.reach ?? 0), 0);
  if (total === 0) return null;
  return Math.round((withReach.filter((p) => p.kind === kind).reduce((sum, p) => sum + (p.reach ?? 0), 0) / total) * 100);
}

/** Quantas publicações há na janela de dias a partir de `now`. */
export function countSince(posts: readonly PostCard[], now: number, days: number): number {
  const from = now - days * 24 * 60 * 60 * 1000;
  return publishedCards(posts).filter((p) => p.sortAt >= from).length;
}

// ---------------------------------------------------------------- botão de atualizar

export interface MediaRefreshSummary {
  contas?: number;
  listadas?: number;
  coletadas?: number;
  falhas?: number;
  puladas?: number;
  adiadas?: number;
  contasRecusadas?: number;
  listagemFalhou?: number;
}

/** O que o botão "Atualizar agora" conta ao dono depois de uma rodada. */
export function describeMediaRefresh(s: MediaRefreshSummary): string {
  if ((s.contasRecusadas ?? 0) > 0) return 'A Meta recusou o token da conta. Reconecte o Instagram em Ajustes > Instagram.';
  if ((s.contas ?? 0) === 0) return 'Conecte o Instagram para coletar os números (Ajustes > Instagram).';
  const parts: string[] = [];
  const done = s.coletadas ?? 0;
  parts.push(done > 0 ? `${done} ${done === 1 ? 'post atualizado' : 'posts atualizados'}` : 'Nenhum post precisou de nova coleta');
  if ((s.falhas ?? 0) > 0) parts.push(`${s.falhas} sem números`);
  if ((s.adiadas ?? 0) > 0) parts.push(`${s.adiadas} ficam para a próxima rodada`);
  if ((s.listagemFalhou ?? 0) > 0) parts.push('a lista de posts não pôde ser lida agora');
  return `${parts.join('; ')}.`;
}
