// Chamadas da caixa à Graph API (login do Facebook). Comentários usam o token guardado; o Direct usa o token da Página
// ligada à conta, obtido na hora e nunca gravado nem enviado ao navegador. O fetch é injetável para os testes.
// A lista nunca segue `paging.next`, porque essa URL traz o token.
import { MetaRefusal, metaCall } from '@/lib/publishing/meta-call';

export const MEDIA_LIMIT = 25;
export const CONVERSATION_LIMIT = 15;
export const MESSAGE_LIMIT = 10;

export interface RawComment {
  id?: unknown;
  text?: unknown;
  username?: unknown;
  from?: { id?: unknown; username?: unknown };
  timestamp?: unknown;
  replies?: { data?: RawComment[] };
}

export interface RawMedia {
  id?: unknown;
  caption?: unknown;
  permalink?: unknown;
  thumbnail_url?: unknown;
  media_url?: unknown;
  media_type?: unknown;
  comments_count?: unknown;
}

export interface RawMessage {
  id?: unknown;
  created_time?: unknown;
  message?: unknown;
  from?: { id?: unknown; username?: unknown };
  to?: { data?: Array<{ id?: unknown; username?: unknown }> };
}

export interface RawConversation {
  id?: unknown;
  messages?: { data?: RawMessage[] };
}

export interface PageAccess {
  pageId: string;
  pageToken: string;
}

export interface CaixaProvider {
  listMedia(token: string, igUserId: string): Promise<RawMedia[]>;
  listComments(token: string, mediaId: string): Promise<RawComment[]>;
  readComment(token: string, commentId: string): Promise<RawComment>;
  replyComment(token: string, commentId: string, message: string): Promise<void>;
  /** A Página ligada à conta do Instagram, ou null se o token não a alcança. */
  findPage(token: string, igUserId: string): Promise<PageAccess | null>;
  /** Permissões concedidas ao token; null quando a Meta não informa (token de Página, por exemplo). */
  grantedPermissions(token: string): Promise<string[] | null>;
  listConversations(pageToken: string, pageId: string): Promise<RawConversation[]>;
  readConversation(pageToken: string, conversationId: string): Promise<RawConversation>;
  sendMessage(pageToken: string, pageId: string, recipientId: string, text: string): Promise<void>;
}

const COMMENT_FIELDS = 'id,text,username,from,timestamp';
const MESSAGES = `messages.limit(${MESSAGE_LIMIT}){id,created_time,from,to,message}`;

const list = <T>(body: unknown): T[] => {
  const data = (body as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as T[]) : [];
};

interface PageRow {
  id?: unknown;
  access_token?: unknown;
  instagram_business_account?: { id?: unknown };
}

export function caixaProvider(fetchImpl: typeof fetch = fetch): CaixaProvider {
  const call = metaCall(fetchImpl);
  const node = encodeURIComponent;

  return {
    async listMedia(token, igUserId) {
      return list<RawMedia>(
        await call('GET', `${node(igUserId)}/media`, token, {
          fields: 'id,caption,permalink,thumbnail_url,media_url,media_type,comments_count',
          limit: String(MEDIA_LIMIT)
        })
      );
    },
    async listComments(token, mediaId) {
      return list<RawComment>(
        await call('GET', `${node(mediaId)}/comments`, token, { fields: `${COMMENT_FIELDS},replies.limit(20){${COMMENT_FIELDS}}`, limit: '50' })
      );
    },
    async readComment(token, commentId) {
      return (await call('GET', node(commentId), token, { fields: `${COMMENT_FIELDS},replies.limit(50){${COMMENT_FIELDS}}` })) as RawComment;
    },
    async replyComment(token, commentId, message) {
      await call('POST', `${node(commentId)}/replies`, token, { message });
    },
    async findPage(token, igUserId) {
      const fields = 'id,access_token,instagram_business_account';
      let pages: PageRow[];
      try {
        pages = list<PageRow>(await call('GET', 'me/accounts', token, { fields, limit: '100' }));
      } catch (error) {
        // Token de Página não tem a lista `accounts` (código 100): ele mesmo é o "me"
        if (!(error instanceof MetaRefusal) || error.code !== 100) throw error;
        const me = (await call('GET', 'me', token, { fields: 'id,instagram_business_account' })) as PageRow;
        pages = [{ ...me, access_token: token }];
      }
      const page = pages.find((p) => p?.instagram_business_account?.id === igUserId);
      if (!page || typeof page.id !== 'string' || typeof page.access_token !== 'string') return null;
      return { pageId: page.id, pageToken: page.access_token };
    },
    async grantedPermissions(token) {
      try {
        const rows = list<{ permission?: unknown; status?: unknown }>(await call('GET', 'me/permissions', token, {}));
        if (rows.length === 0) return null;
        return rows.filter((r) => r.status === 'granted' && typeof r.permission === 'string').map((r) => r.permission as string);
      } catch {
        // É só diagnóstico: sem resposta, a mensagem cita todas as permissões
        return null;
      }
    },
    async listConversations(pageToken, pageId) {
      return list<RawConversation>(
        await call('GET', `${node(pageId)}/conversations`, pageToken, {
          platform: 'instagram',
          fields: `id,${MESSAGES}`,
          limit: String(CONVERSATION_LIMIT)
        })
      );
    },
    async readConversation(pageToken, conversationId) {
      return (await call('GET', node(conversationId), pageToken, { fields: `id,${MESSAGES}` })) as RawConversation;
    },
    async sendMessage(pageToken, pageId, recipientId, text) {
      await call('POST', `${node(pageId)}/messages`, pageToken, {
        recipient: JSON.stringify({ id: recipientId }),
        messaging_type: 'RESPONSE',
        message: JSON.stringify({ text })
      });
    }
  };
}
