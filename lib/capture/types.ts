// Contrato da captura e do rastreio (docs/plano-captura-e-rastreio.md): links rastreados, configuração por empresa,
// o que a página pública recebe e os resultados. Só tipos e constantes: serve ao servidor, à tela e aos testes.

export const LINK_DESTINATIONS = ['formulario', 'whatsapp', 'site'] as const;
export type LinkDestination = (typeof LINK_DESTINATIONS)[number];

export const LINK_ORIGINS = ['post', 'story', 'funil', 'anuncio', 'avulso'] as const;
export type LinkOrigin = (typeof LINK_ORIGINS)[number];
export const LINK_ORIGIN_LABEL: Record<LinkOrigin, string> = { post: 'Post', story: 'Story', funil: 'Peça de funil', anuncio: 'Anúncio', avulso: 'Outro lugar' };

export const CAPTURE_LIMITS = { titulo: 120, aceite: 600, politicaUrl: 500, corpo: 4000 } as const;

export const DEFAULT_CONSENT = 'Autorizo o contato por WhatsApp ou e-mail sobre o que pedi aqui. Posso pedir a exclusão dos meus dados quando quiser.';

export interface LinkInput {
  titulo: string;
  destino: LinkDestination;
  origem: LinkOrigin;
  date: string | null;
  slot: number | null;
  funnelId: string | null;
  pieceId: string | null;
  naBio: boolean;
  /** Só no destino `site`: a página de compra para onde o link leva. */
  url?: string | null;
}

export interface TrackedLink extends LinkInput {
  id: string;
  workspaceId: string;
  codigo: string;
  ativo: boolean;
  cliques: number;
  createdAt: string;
}

/** O link como o dono o vê (sem o id da empresa). */
export type LinkView = Omit<TrackedLink, 'workspaceId'>;

export interface CaptureConfig {
  bioCodigo: string;
  whatsapp: string | null;
  /** Nulo = o texto padrão. */
  aceiteTexto: string | null;
  politicaUrl: string | null;
}

export type CaptureConfigEdit = Omit<CaptureConfig, 'bioCodigo'>;

/** O que a página pública de um link recebe. Nada interno: nem id, nem empresa. */
export interface PublicLinkView {
  titulo: string;
  empresa: string | null;
  modo: LinkDestination;
  /** Só no modo `site`: o endereço de compra já com o código do link (`ic`) e os UTM. */
  siteUrl?: string;
  /** Só no modo `whatsapp`: montado no servidor com o número configurado, nunca com algo do endereço. */
  whatsappUrl: string | null;
  aceite: string;
  politicaUrl: string | null;
}

export interface BioView {
  empresa: string | null;
  links: { titulo: string; codigo: string }[];
}

export interface ResultRow {
  chave: string;
  titulo: string;
  origem: LinkOrigin;
  date: string | null;
  slot: number | null;
  cliques: number;
  /** Nulo = sem como saber (link direto para o WhatsApp sem contato ligado a ele). */
  contatos: number | null;
  vendas: number | null;
  valorCentavos: number | null;
  /** As linhas de mídia do Instagram deste post (para a gaveta de Publicações). */
  mediaRowIds: string[];
}
