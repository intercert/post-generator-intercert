// Pedidos da tela da caixa às rotas do próprio app. O token do Instagram nunca passa por aqui.
import { apiJson, errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import { leadContact } from '@/lib/inbox-social/lead';
import type { CaixaKind, CommentList, ConversationList, Suggestion } from '@/lib/inbox-social/types';

export const loadComments = () => apiJson<CommentList>('/api/caixa/comentarios', { cache: 'no-store' });
export const loadConversations = () => apiJson<ConversationList>('/api/caixa/direct', { cache: 'no-store' });

export const sendReply = (kind: CaixaKind, id: string, texto: string) =>
  apiJson<{ ok: true }>(`/api/caixa/${kind === 'comentario' ? 'comentarios' : 'direct'}/responder`, jsonRequest('POST', { id, texto }));

export const setMark = (tipo: CaixaKind, chave: string, marcado: boolean) => apiJson<{ ok: true }>('/api/caixa/marcar', jsonRequest('POST', { tipo, chave, marcado }));

export async function suggest(input: { tipo: CaixaKind; autor: string; texto: string; contexto: string[] }): Promise<Suggestion> {
  const fallback = 'Não foi possível pedir a sugestão. Tente de novo.';
  const res = await fetch('/api/caixa/sugestao', jsonRequest('POST', input));
  if (!res.ok) throw new Error(await errorFrom(res, fallback));
  return readKeepAliveJson<Suggestion>(res, fallback);
}

export const createLeadFrom = (username: string, kind: CaixaKind, texto: string) =>
  apiJson<unknown>(
    '/api/leads',
    jsonRequest('POST', {
      lead: {
        nome: `@${username}`,
        contato: leadContact(username),
        origem: kind === 'comentario' ? 'post' : 'outro',
        notas: `${kind === 'comentario' ? 'Comentou' : 'Escreveu no Direct'}: ${texto}`.slice(0, 1500)
      }
    })
  );
