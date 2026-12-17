// Tipos e listas das mídias da conta (posts de feed, reels e carrosséis). Sem imports de servidor: pode ir para o navegador.

/** Tipo da mídia para o painel. Reels e feed vêm de `media_product_type`; carrossel, de `media_type`. */
export const MEDIA_TIPOS = ['REELS', 'FEED', 'CAROUSEL'] as const;
export type MediaTipo = (typeof MEDIA_TIPOS)[number];

/** Nomes das métricas da Meta que o painel lê (pela página de insights de mídia, lida em 2026-12-16). */
export const MEDIA_METRIC_NAMES = [
  'reach',
  'views',
  'saved',
  'shares',
  'likes',
  'comments',
  'total_interactions',
  'profile_visits',
  'follows',
  'ig_reels_avg_watch_time',
  'ig_reels_video_view_total_time',
  'reels_skip_rate'
] as const;
export type MediaMetricName = (typeof MEDIA_METRIC_NAMES)[number];

/** Números de uma mídia. `null` é "a Meta não devolveu"; zero é zero de verdade. Tempos em milissegundos. */
export interface MediaValues {
  reach: number | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  saved: number | null;
  shares: number | null;
  totalInteractions: number | null;
  profileVisits: number | null;
  follows: number | null;
  /** Só de reel. */
  avgWatchTime: number | null;
  /** Só de reel. */
  totalWatchTime: number | null;
  /** Só de reel. */
  skipRate: number | null;
}

export const EMPTY_MEDIA_VALUES: MediaValues = {
  reach: null,
  views: null,
  likes: null,
  comments: null,
  saved: null,
  shares: null,
  totalInteractions: null,
  profileVisits: null,
  follows: null,
  avgWatchTime: null,
  totalWatchTime: null,
  skipRate: null
};

/** Em que campo de `MediaValues` cada métrica da Meta é guardada. */
export const METRIC_FIELD: Record<MediaMetricName, keyof MediaValues> = {
  reach: 'reach',
  views: 'views',
  saved: 'saved',
  shares: 'shares',
  likes: 'likes',
  comments: 'comments',
  total_interactions: 'totalInteractions',
  profile_visits: 'profileVisits',
  follows: 'follows',
  ig_reels_avg_watch_time: 'avgWatchTime',
  ig_reels_video_view_total_time: 'totalWatchTime',
  reels_skip_rate: 'skipRate'
};

/** Nome de cada métrica para o dono (usado nos avisos de "não veio da Meta"). */
export const METRIC_LABEL: Record<MediaMetricName, string> = {
  reach: 'alcance',
  views: 'visualizações',
  saved: 'salvamentos',
  shares: 'compartilhamentos',
  likes: 'curtidas',
  comments: 'comentários',
  total_interactions: 'interações',
  profile_visits: 'visitas ao perfil',
  follows: 'seguidores ganhos',
  ig_reels_avg_watch_time: 'tempo médio assistido',
  ig_reels_video_view_total_time: 'tempo total assistido',
  reels_skip_rate: 'taxa de pulos'
};

const COMMON: readonly MediaMetricName[] = ['reach', 'views', 'saved', 'shares', 'likes', 'comments', 'total_interactions'];

/**
 * Métricas pedidas por tipo. Feed e carrossel pedem as mesmas (a doc da Meta não lista o carrossel; se ela recusar
 * tudo, a coleta grava "sem números"). Reels não têm visitas ao perfil nem seguidores ganhos na doc.
 */
export const METRICS_BY_TIPO: Record<MediaTipo, readonly MediaMetricName[]> = {
  FEED: [...COMMON, 'profile_visits', 'follows'],
  CAROUSEL: [...COMMON, 'profile_visits', 'follows'],
  REELS: [...COMMON, 'ig_reels_avg_watch_time', 'ig_reels_video_view_total_time', 'reels_skip_rate']
};

/** Uma mídia como a Meta a lista, já normalizada. */
export interface ListedMedia {
  mediaId: string;
  mediaType: string;
  tipo: MediaTipo;
  permalink: string | null;
  thumbnailUrl: string | null;
  legenda: string | null;
  publishedAt: Date;
  /** Curtidas e comentários da listagem (só `instagram_basic`); nulo se a Meta não mandou (curtidas ocultas, por exemplo). */
  likeCount?: number | null;
  commentCount?: number | null;
}

export interface MediaListing {
  midias: ListedMedia[];
  /** Quando a lista não veio inteira (uma página falhou depois da primeira). */
  aviso?: string;
}

export interface MediaInsightsResult {
  valores: MediaValues;
  /** Quando só parte das métricas veio: o que faltou, em português. */
  aviso?: string;
}

/** O que o núcleo precisa da Meta para as mídias. Implementado em instagram-media.ts. */
export interface MediaProvider {
  /** Lista as mídias mais recentes da conta. Lança ApiError se a Meta recusar a primeira página. */
  listarMidias(token: string, igUserId: string): Promise<MediaListing>;
  /** Números de uma mídia, com as métricas certas para o tipo. Lança ApiError se a Meta recusar tudo. */
  lerInsightsMidia(token: string, mediaId: string, tipo: MediaTipo): Promise<MediaInsightsResult>;
}
