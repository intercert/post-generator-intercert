// Contrato do provedor de publicação (AD-1). O painel só fala com a rede social por aqui; a primeira
// implementação é a API do Instagram pela Meta (instagram-meta.ts). Os demais métodos (publicar, insights)
// entram nas histórias deles.

/** Conta confirmada pela rede social. */
export interface VerifiedAccount {
  igUserId: string;
  username: string;
}

export interface PublishingProvider {
  /** Confere o token e o ID da conta; lança ApiError com o motivo se a rede social recusar. */
  verificarConta(token: string, igUserId: string): Promise<VerifiedAccount>;
}

/** Estados da conta no banco (espelham o enum InstagramEstado). */
export type InstagramEstado = 'conectada' | 'perto_de_vencer' | 'vencida' | 'revogada';

/** O que a tela recebe sobre a conta. Nunca inclui o token, cifrado ou não. */
export type AccountView =
  | { conectada: false }
  | { conectada: true; igUserId: string; username: string; estado: InstagramEstado; motivo: string | null; conectadaEm: string };
