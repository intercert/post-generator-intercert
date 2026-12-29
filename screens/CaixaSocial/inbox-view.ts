// Comentário e conversa do Direct viram o mesmo item de caixa de entrada, para a lista e a conversa terem uma forma só.
import { conversationMarkKey } from '@/lib/inbox-social/mark';
import type { CaixaKind, CommentView, ConversationView } from '@/lib/inbox-social/types';

export type Filter = 'pendente' | 'todos';

export interface InboxMessage {
  id: string;
  autor: string;
  texto: string;
  quando: string | null;
  nossa: boolean;
}

export interface InboxItem {
  kind: CaixaKind;
  id: string;
  /** Usuário do Instagram, sem @; vazio quando a Meta não informa. */
  autor: string;
  situacao: CommentView['situacao'];
  jaELead: boolean;
  mensagens: InboxMessage[];
  /** O que se responde: o comentário, ou a última mensagem da pessoa. */
  texto: string;
  /** Legenda do post ou mensagens anteriores, para a IA. */
  contexto: string[];
  /** Chave da marca de "não precisa responder". */
  chave: string;
  post: CommentView['post'] | null;
  podeResponder: boolean;
  respondaAte: string | null;
}

export function fromComment(c: CommentView): InboxItem {
  return {
    kind: 'comentario',
    id: c.id,
    autor: c.autor,
    situacao: c.situacao,
    jaELead: c.jaELead,
    mensagens: [{ id: c.id, autor: c.autor, texto: c.texto, quando: c.quando, nossa: false }, ...c.respostas],
    texto: c.texto,
    contexto: c.post.legenda ? [`Legenda do post: ${c.post.legenda}`] : [],
    chave: c.id,
    post: c.post,
    podeResponder: true,
    respondaAte: null
  };
}

export function fromConversation(c: ConversationView): InboxItem {
  const autor = c.pessoa === 'sem nome' ? '' : c.pessoa;
  return {
    kind: 'direct',
    id: c.id,
    autor,
    situacao: c.situacao,
    jaELead: c.jaELead,
    mensagens: c.mensagens.map((m) => ({ ...m, autor })),
    texto: c.mensagens.findLast((m) => !m.nossa)?.texto ?? '',
    contexto: c.mensagens.slice(-10).map((m) => `${m.nossa ? 'Empresa' : 'Pessoa'}: ${m.texto}`),
    chave: conversationMarkKey(c),
    post: null,
    podeResponder: c.janelaAberta,
    respondaAte: c.respondaAte
  };
}

/** Os itens do filtro. O que está aberto continua na lista mesmo depois de respondido, para não sumir da frente de quem respondeu. */
export function visibleItems(items: InboxItem[], filter: Filter, openId: string | null): InboxItem[] {
  return filter === 'todos' ? items : items.filter((i) => i.situacao === 'pendente' || i.id === openId);
}

export const handleOf = (autor: string): string => (autor ? `@${autor}` : 'Pessoa sem nome');

/** Separa o que aconteceu do passo a passo, que nas recusas de permissão da Meta é longo. */
export function splitNotice(message: string): { resumo: string; comoResolver: string } {
  const [resumo, ...rest] = message.split('Como adicionar:');
  return { resumo: resumo.trim(), comoResolver: rest.join('Como adicionar:').trim() };
}
