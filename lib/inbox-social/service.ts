// O que a caixa faz: listar e responder comentários e Direct. Sem Next e sem Prisma: a conta, o provedor da Meta e as
// marcas entram por parâmetro. A Meta é lida na hora (sem webhook) e nada é enviado sem o clique do dono.
import { ApiError } from '@/lib/api-error';
import { leadContact } from './lead';
import { conversationMarkKey } from './mark';
import type { CaixaProvider, PageAccess, RawComment, RawMedia } from './meta';
import {
  commentSituation,
  commentView,
  conversationSituation,
  isPermissionRefusal,
  parseCommentId,
  parseConversation,
  parseConversationId,
  parseReplyText,
  permissionMessage,
  repliesOf,
  windowOpen,
  type Own
} from './rules';
import type { CaixaKind, CommentList, ConversationList } from './types';

/** Quantos posts com comentário são abertos por vez (cada um é um pedido à Meta). */
export const COMMENTED_MEDIA_LIMIT = 10;

export interface MarkRepo {
  /** As chaves marcadas como "não precisa responder". */
  keys(workspaceId: string, kind: CaixaKind): Promise<{ has(key: string): boolean }>;
  set(workspaceId: string, kind: CaixaKind, key: string, marked: boolean): Promise<void>;
}

export interface CaixaContext {
  workspaceId: string;
  token: string;
  account: Own;
  provider: CaixaProvider;
  marks: MarkRepo;
  /** `contato` de cada lead, em minúsculas. */
  leadContacts: () => Promise<string[]>;
  now?: () => Date;
}

const alreadyLead = (contacts: string[], username: string) => contacts.includes(leadContact(username).toLowerCase());

/** Marcas e leads são extras: falha no banco (tabela ainda não migrada, por exemplo) não derruba a caixa. */
async function extras(ctx: CaixaContext, kind: CaixaKind, avisos: string[]) {
  const marks = await ctx.marks.keys(ctx.workspaceId, kind).catch(() => {
    avisos.push('Não foi possível ler o que você marcou como resolvido. Se o sistema acabou de ser atualizado, falta rodar a migração do banco.');
    return new Set<string>();
  });
  const contacts = await ctx.leadContacts().catch(() => [] as string[]);
  return { marks, contacts };
}

async function refuse(ctx: CaixaContext, kind: CaixaKind, error: unknown): Promise<never> {
  if (!isPermissionRefusal(error)) throw error;
  const granted = await ctx.provider.grantedPermissions(ctx.token);
  throw new ApiError(permissionMessage(kind, granted), 403);
}

export async function listComments(ctx: CaixaContext): Promise<CommentList> {
  const avisos: string[] = [];
  let medias: RawMedia[];
  try {
    medias = await ctx.provider.listMedia(ctx.token, ctx.account.igUserId);
  } catch (error) {
    return refuse(ctx, 'comentario', error);
  }
  const commented = medias.filter((m) => typeof m.id === 'string' && typeof m.comments_count === 'number' && m.comments_count > 0).slice(0, COMMENTED_MEDIA_LIMIT);

  const results = await Promise.all(
    commented.map(async (media) => {
      try {
        return { media, comments: await ctx.provider.listComments(ctx.token, media.id as string) };
      } catch (error) {
        return { media, error };
      }
    })
  );
  const failed = results.filter((r) => 'error' in r);
  // Permissão, ou tudo falhou: é erro da caixa inteira
  const fatal = failed.find((r) => isPermissionRefusal(r.error)) ?? (failed.length && failed.length === results.length ? failed[0] : undefined);
  if (fatal) return refuse(ctx, 'comentario', fatal.error);
  if (failed.length) avisos.push('A Meta não devolveu os comentários de alguns posts. Atualize daqui a pouco.');

  // Sem instagram_manage_comments a Meta costuma devolver a lista vazia em vez de um erro
  if (commented.length && !failed.length && results.every((r) => !('comments' in r) || !r.comments?.length)) {
    const granted = await ctx.provider.grantedPermissions(ctx.token);
    if (!granted || !granted.includes('instagram_manage_comments')) {
      avisos.push(`A Meta diz que há comentários, mas não os entregou. ${permissionMessage('comentario', granted)}`);
    }
  }

  const { marks, contacts } = await extras(ctx, 'comentario', avisos);
  const comentarios = results.flatMap((r) =>
    ('comments' in r ? (r.comments as RawComment[]) : []).flatMap((raw) => {
      const view = commentView(raw, r.media, ctx.account);
      return view ? [{ ...view, situacao: commentSituation(view, marks.has(view.id)), jaELead: alreadyLead(contacts, view.autor) }] : [];
    })
  );
  comentarios.sort((a, b) => (b.quando ?? '').localeCompare(a.quando ?? ''));
  return { comentarios, avisos };
}

export async function replyComment(ctx: CaixaContext, body: Record<string, unknown>): Promise<void> {
  const id = parseCommentId(body.id);
  const text = parseReplyText(body.texto, 'comentario');
  try {
    // Clique repetido ou resposta que a Meta recebeu antes de a rede cair: não publica duas vezes o mesmo texto
    const current = await ctx.provider.readComment(ctx.token, id);
    if (repliesOf(current, ctx.account).some((r) => r.nossa && r.texto.trim() === text)) {
      throw new ApiError('Essa mesma resposta já foi publicada nesse comentário. Atualize a lista.', 409);
    }
    await ctx.provider.replyComment(ctx.token, id, text);
  } catch (error) {
    return refuse(ctx, 'comentario', error);
  }
}

async function pageOf(ctx: CaixaContext): Promise<PageAccess> {
  const page = await ctx.provider.findPage(ctx.token, ctx.account.igUserId);
  if (page) return page;
  const granted = await ctx.provider.grantedPermissions(ctx.token);
  throw new ApiError(`Não achei a Página do Facebook ligada a essa conta. ${permissionMessage('direct', granted)}`, 403);
}

export async function listConversations(ctx: CaixaContext): Promise<ConversationList> {
  const avisos: string[] = [];
  const now = ctx.now?.() ?? new Date();
  let raws;
  try {
    const page = await pageOf(ctx);
    raws = await ctx.provider.listConversations(page.pageToken, page.pageId);
  } catch (error) {
    return refuse(ctx, 'direct', error);
  }
  const { marks, contacts } = await extras(ctx, 'direct', avisos);
  const conversas = raws.flatMap((raw) => {
    const parsed = parseConversation(raw, ctx.account);
    if (!parsed) return [];
    // O ID da pessoa fica no servidor
    const view = { id: parsed.id, pessoa: parsed.pessoa, mensagens: parsed.mensagens, respondaAte: parsed.respondaAte };
    return [
      {
        ...view,
        janelaAberta: windowOpen(view.respondaAte, now),
        situacao: conversationSituation(view.mensagens, marks.has(conversationMarkKey(view))),
        jaELead: alreadyLead(contacts, view.pessoa)
      }
    ];
  });
  conversas.sort((a, b) => (b.mensagens.at(-1)?.quando ?? '').localeCompare(a.mensagens.at(-1)?.quando ?? ''));
  return { conversas, avisos };
}

/** Responde um Direct. A pessoa e a janela de 24 h são relidas na Meta: o navegador só diz a conversa e o texto. */
export async function replyConversation(ctx: CaixaContext, body: Record<string, unknown>): Promise<void> {
  const id = parseConversationId(body.id);
  const text = parseReplyText(body.texto, 'direct');
  try {
    const page = await pageOf(ctx);
    const conversation = parseConversation(await ctx.provider.readConversation(page.pageToken, id), ctx.account);
    if (!conversation) throw new ApiError('Não encontrei essa conversa. Atualize a lista.', 404);
    if (!windowOpen(conversation.respondaAte, ctx.now?.() ?? new Date())) {
      throw new ApiError('Passaram mais de 24 horas desde a última mensagem da pessoa. A Meta não deixa responder por aqui; use o aplicativo do Instagram.', 409);
    }
    await ctx.provider.sendMessage(page.pageToken, page.pageId, conversation.recipientId, text);
  } catch (error) {
    return refuse(ctx, 'direct', error);
  }
}
