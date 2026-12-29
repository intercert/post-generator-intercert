// Constantes de publicação que a tela e o servidor usam. Sem imports de servidor: pode ir para o navegador.

export const STORY_FORMAT_ID = 'instagram-story';

/** O que o painel publica no Instagram: feed e story de imagem. Carrossel e reel ficam fora. */
export const PUBLISHABLE_FORMATS: readonly string[] = ['instagram-feed-quadrado', 'instagram-feed-retrato', STORY_FORMAT_ID];

export const isStoryFormat = (formatId: string): boolean => formatId === STORY_FORMAT_ID;

export const UNPUBLISHABLE_FORMAT = 'O painel só publica no Instagram posts de feed (quadrado ou retrato) e stories.';

/** Limite de caracteres da legenda do Instagram (os formatos de feed já usam o mesmo número). */
export const CAPTION_LIMIT = 2200;

/** Métricas de insights coletadas de cada post de feed (nomes da Meta). `views` fica de fora: a Meta a marca "em desenvolvimento". */
export const INSIGHT_METRICS = ['reach', 'saved', 'shares', 'likes', 'comments', 'total_interactions'] as const;
export type InsightMetric = (typeof INSIGHT_METRICS)[number];

/** Nome de cada métrica para o dono. */
export const INSIGHT_LABEL: Record<InsightMetric, string> = {
  reach: 'alcance',
  saved: 'salvamentos',
  shares: 'compartilhamentos',
  likes: 'curtidas',
  comments: 'comentários',
  total_interactions: 'interações'
};

/** Nome que o painel gravava em `Post.imageProvider` quando as IAs de imagem falhavam e entrava uma foto fixa. Posts antigos ainda o têm. */
export const PLACEHOLDER_IMAGE_PROVIDER = 'Imagem padrão (as IAs de imagem falharam)';

