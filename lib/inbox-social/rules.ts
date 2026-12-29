// Regras puras da caixa: normalizar o que a Meta manda, a janela de 24 h do Direct, limites de envio e a mensagem de
// permissão que falta.
import { ApiError } from '@/lib/api-error';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import type { RawComment, RawConversation, RawMedia, RawMessage } from './meta';
import { COMMENT_REPLY_MAX, DIRECT_REPLY_MAX_BYTES, type CaixaKind, type CommentView, type ConversationView, type ReplyView } from './types';

export const DIRECT_WINDOW_MS = 24 * 60 * 60 * 1000;

/** A conta da empresa, para saber o que já é resposta nossa. */
export interface Own {
  igUserId: string;
  username: string;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** ISO válido ou null (a Meta manda `+0000`). */
export function isoOf(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isOwn(who: { id?: unknown; username?: unknown }, own: Own): boolean {
  return str(who.id) === own.igUserId || (str(who.username) !== '' && str(who.username).toLowerCase() === own.username.toLowerCase());
}

const authorOf = (c: RawComment): string => str(c.username) || str(c.from?.username);
const whoOf = (c: RawComment) => ({ id: c.from?.id, username: authorOf(c) });

export function repliesOf(comment: RawComment, own: Own): ReplyView[] {
  const data = Array.isArray(comment.replies?.data) ? comment.replies.data : [];
  return data
    .filter((r) => str(r?.id))
    .map((r) => ({ id: str(r.id), autor: authorOf(r), texto: str(r.text), quando: isoOf(r.timestamp), nossa: isOwn(whoOf(r), own) }))
    .sort((a, b) => (a.quando ?? '').localeCompare(b.quando ?? ''));
}

/** Um comentário de terceiro pronto para a tela; null se for da própria conta ou vier sem ID. */
export function commentView(raw: RawComment, media: RawMedia, own: Own): Omit<CommentView, 'situacao' | 'jaELead'> | null {
  const id = str(raw?.id);
  if (!id || isOwn(whoOf(raw), own)) return null;
  const image = str(media.thumbnail_url) || (media.media_type === 'VIDEO' ? '' : str(media.media_url));
  return {
    id,
    autor: authorOf(raw),
    texto: str(raw.text),
    quando: isoOf(raw.timestamp),
    respostas: repliesOf(raw, own),
    post: { id: str(media.id), legenda: str(media.caption), link: str(media.permalink) || null, imagem: image || null }
  };
}

export function commentSituation(view: { respostas: ReplyView[] }, marked: boolean): CommentView['situacao'] {
  if (view.respostas.some((r) => r.nossa)) return 'respondido';
  return marked ? 'marcado' : 'pendente';
}

/** Até quando dá para responder, contando da última mensagem que a pessoa mandou. */
export function replyDeadline(lastIncoming: string | null): string | null {
  return lastIncoming ? new Date(new Date(lastIncoming).getTime() + DIRECT_WINDOW_MS).toISOString() : null;
}

export function windowOpen(deadline: string | null, now: Date): boolean {
  return deadline !== null && now.getTime() < new Date(deadline).getTime();
}

export interface ParsedConversation {
  id: string;
  pessoa: string;
  /** ID da pessoa para a Meta (IGSID). Fica no servidor. */
  recipientId: string;
  mensagens: ConversationView['mensagens'];
  respondaAte: string | null;
}

/** Uma conversa da Meta (mensagens da mais nova para a mais antiga) já em ordem de leitura; null se não der para saber com quem é. */
export function parseConversation(raw: RawConversation, own: Own): ParsedConversation | null {
  const id = str(raw?.id);
  const data: RawMessage[] = Array.isArray(raw?.messages?.data) ? raw.messages.data : [];
  if (!id || data.length === 0) return null;
  let person: { id?: unknown; username?: unknown } | undefined;
  for (const m of data) {
    person = m.from && !isOwn(m.from, own) ? m.from : m.to?.data?.find((t) => !isOwn(t, own));
    if (str(person?.id)) break;
  }
  if (!str(person?.id)) return null;
  const mensagens = data
    .map((m) => ({ id: str(m.id), texto: str(m.message) || '[anexo, áudio ou compartilhamento]', quando: isoOf(m.created_time), nossa: isOwn(m.from ?? {}, own) }))
    .filter((m) => m.id)
    .sort((a, b) => (a.quando ?? '').localeCompare(b.quando ?? ''));
  const lastIncoming = [...mensagens].reverse().find((m) => !m.nossa)?.quando ?? null;
  return { id, pessoa: str(person?.username) || 'sem nome', recipientId: str(person?.id), mensagens, respondaAte: replyDeadline(lastIncoming) };
}

export function conversationSituation(mensagens: Array<{ nossa: boolean }>, marked: boolean): ConversationView['situacao'] {
  if (mensagens.at(-1)?.nossa) return 'respondido';
  return marked ? 'marcado' : 'pendente';
}

const bytes = (text: string) => new TextEncoder().encode(text).length;

/** O texto que o dono vai enviar, conferido. Nada é cortado em silêncio. */
export function parseReplyText(value: unknown, kind: CaixaKind): string {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new ApiError('Escreva a resposta antes de enviar.', 400);
  if (kind === 'comentario' && text.length > COMMENT_REPLY_MAX) {
    throw new ApiError(`A resposta passou de ${COMMENT_REPLY_MAX} caracteres. Encurte o texto.`, 400);
  }
  if (kind === 'direct' && bytes(text) > DIRECT_REPLY_MAX_BYTES) {
    throw new ApiError('A mensagem passou do limite do Direct (cerca de 1.000 caracteres). Encurte o texto.', 400);
  }
  return text;
}

export function parseCommentId(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{5,40}$/.test(value)) throw new ApiError('O comentário pedido é inválido.', 400);
  return value;
}

export function parseConversationId(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_=-]{5,300}$/.test(value)) throw new ApiError('A conversa pedida é inválida.', 400);
  return value;
}

export const PERMISSIONS: Record<CaixaKind, readonly string[]> = {
  comentario: ['instagram_basic', 'instagram_manage_comments', 'pages_show_list', 'pages_read_engagement'],
  direct: ['instagram_basic', 'instagram_manage_messages', 'pages_manage_metadata', 'pages_show_list']
};

const HOW_TO_ADD =
  'Como adicionar: no painel de desenvolvedores da Meta, inclua as permissões no app, gere um token novo marcando todas elas (mais as que já usa para publicar) e cole em Ajustes > Instagram. Se a Página está num Gerenciador de Negócios, marque também business_management.';

const DIRECT_EXTRA =
  ' No aplicativo do Instagram, ative também: Configurações, Mensagens e respostas ao story, Controles de mensagens, Ferramentas conectadas, "Permitir acesso às mensagens". Para conversar com quem não tem função no seu app, a Meta exige Acesso Avançado (revisão do app).';

/** Mensagem de permissão: cita só as que faltam quando a Meta informa o que o token tem. */
export function permissionMessage(kind: CaixaKind, granted: readonly string[] | null): string {
  const all = PERMISSIONS[kind];
  const missing = granted ? all.filter((p) => !granted.includes(p)) : all;
  const what = kind === 'direct' ? 'ler e responder o Direct' : 'ler e responder comentários';
  const list = missing.length
    ? `${missing.length === 1 ? 'Falta a permissão' : 'Confira as permissões'} ${missing.join(', ')}.`
    : 'O token parece ter as permissões, mas a Meta recusou o acesso desta conta ou Página.';
  return `O token do Instagram não conseguiu ${what}. ${list} ${HOW_TO_ADD}${kind === 'direct' ? DIRECT_EXTRA : ''}`;
}

/** Recusa por falta de permissão ou de capacidade do app (não marca a conta como recusada). */
export function isPermissionRefusal(error: unknown): error is MetaRefusal {
  if (!(error instanceof MetaRefusal) || error.code === undefined) return false;
  // Janela de 24 h vem com o código 10, mas não é falta de permissão
  if (/outside of allowed window/i.test(error.detail)) return false;
  return [3, 10, 200, 230].includes(error.code);
}
