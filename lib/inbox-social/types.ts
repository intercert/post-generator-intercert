// Contrato da caixa de comentários e Direct do Instagram. Nada aqui importa Prisma, Next nem rede.
// Os textos de comentários e mensagens são de terceiros: valem como dado, nunca como instrução.

export const CAIXA_KINDS = ['comentario', 'direct'] as const;
export type CaixaKind = (typeof CAIXA_KINDS)[number];

/** Limites de envio. O Direct da Meta conta bytes (UTF-8); o comentário, caracteres. */
export const COMMENT_REPLY_MAX = 1000;
export const DIRECT_REPLY_MAX_BYTES = 1000;

export interface ReplyView {
  id: string;
  autor: string;
  texto: string;
  quando: string | null;
  nossa: boolean;
}

export interface CommentView {
  id: string;
  autor: string;
  texto: string;
  quando: string | null;
  respostas: ReplyView[];
  post: { id: string; legenda: string; link: string | null; imagem: string | null };
  situacao: 'pendente' | 'respondido' | 'marcado';
  jaELead: boolean;
}

export interface MessageView {
  id: string;
  texto: string;
  quando: string | null;
  nossa: boolean;
}

export interface ConversationView {
  id: string;
  /** Usuário do Instagram da outra pessoa. */
  pessoa: string;
  /** Da mais antiga para a mais nova. */
  mensagens: MessageView[];
  /** Fim da janela de 24 h (ISO); nulo quando a pessoa não mandou nada nas mensagens lidas. */
  respondaAte: string | null;
  janelaAberta: boolean;
  situacao: 'pendente' | 'respondido' | 'marcado';
  jaELead: boolean;
}

export interface CommentList {
  comentarios: CommentView[];
  avisos: string[];
}

export interface ConversationList {
  conversas: ConversationView[];
  avisos: string[];
}

export interface Suggestion {
  sugestao: string;
  aviso?: string;
}
