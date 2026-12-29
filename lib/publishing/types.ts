// Contrato do provedor de publicação (AD-1). O painel só fala com a rede social por aqui; a primeira
// implementação é a API do Instagram pela Meta (instagram-meta.ts).

import type { InsightMetric } from '@/lib/publishing/constants';

/** Conta confirmada pela rede social. */
export interface VerifiedAccount {
  igUserId: string;
  username: string;
}

/** Quanto da cota de publicações das últimas 24 h já foi usada. */
export interface PublishingLimit {
  usado: number;
  total: number;
}

/** Situação do contêiner de mídia na Meta (a imagem é baixada e processada antes de poder publicar). */
export type ContainerStatus = 'FINISHED' | 'IN_PROGRESS' | 'ERROR' | 'EXPIRED' | 'PUBLISHED';

/** Números de um post. `null` é "a rede social não devolveu"; zero é zero de verdade. */
export type InsightValues = Record<InsightMetric, number | null>;

export interface InsightsResult {
  valores: InsightValues;
  /** Quando só parte das métricas veio: o que faltou, em português, para o dono. */
  aviso?: string;
}

export interface PublishingProvider {
  /** Confere o token e o ID da conta; lança ApiError com o motivo se a rede social recusar. */
  verificarConta(token: string, igUserId: string): Promise<VerifiedAccount>;
  /** Cota de publicações por API nas últimas 24 h. */
  lerLimite(token: string, igUserId: string): Promise<PublishingLimit>;
  /** Primeiro passo de publicar: a Meta baixa a imagem da URL pública e prepara o contêiner. */
  /** Com `story` o contêiner é de story (`media_type=STORIES`) e a legenda não é enviada. */
  criarConteiner(token: string, igUserId: string, post: { imageUrl: string; legenda: string; story: boolean }): Promise<{ creationId: string }>;
  statusConteiner(token: string, creationId: string): Promise<{ status: ContainerStatus; detalhe?: string }>;
  /** Segundo passo: publica o contêiner pronto (no feed ou nos stories, conforme ele foi criado). */
  publicarConteiner(token: string, igUserId: string, creationId: string): Promise<{ mediaId: string }>;
  /** Números de um post já publicado. Lança ApiError com o motivo se a rede social recusar. */
  lerInsights(token: string, mediaId: string): Promise<InsightsResult>;
}

/** Estados da conta no banco (espelham o enum InstagramEstado). */
export type InstagramEstado = 'conectada' | 'perto_de_vencer' | 'vencida' | 'revogada';

/** O que a tela recebe sobre a conta. Nunca inclui o token, cifrado ou não. */
export type AccountView =
  | { conectada: false }
  | { conectada: true; igUserId: string; username: string; estado: InstagramEstado; motivo: string | null; conectadaEm: string };

/** Estados da publicação no banco (espelham o enum PublicationEstado). */
export type PublicationEstado = 'rascunho' | 'aprovada' | 'agendada' | 'publicando' | 'publicada' | 'falhou';

/** O que a tela recebe sobre uma publicação. Nunca inclui o JPEG, o token nem o endereço assinado. */
export interface PublicationView {
  id: string;
  estado: PublicationEstado;
  motivo: string | null;
  mediaId: string | null;
  approvedAt: string;
  /** Quando o painel vai publicar, se a publicação está agendada. */
  agendadaPara: string | null;
  publishedAt: string | null;
}
