import { describe, expect, it } from 'vitest';
import type { CommentView, ConversationView } from '@/lib/inbox-social/types';
import { formatAgo } from './format';
import { fromComment, fromConversation, splitNotice, visibleItems } from './inbox-view';

const comment = (over: Partial<CommentView> = {}): CommentView => ({
  id: '1',
  autor: 'ana',
  texto: 'Quanto custa?',
  quando: '2026-12-29T10:00:00.000Z',
  respostas: [],
  post: { id: 'p', legenda: 'Certificado digital', link: null, imagem: null },
  situacao: 'pendente',
  jaELead: false,
  ...over
});

const conversation = (over: Partial<ConversationView> = {}): ConversationView => ({
  id: 'c1',
  pessoa: 'bia',
  mensagens: [
    { id: 'm1', texto: 'Oi', quando: '2026-12-29T09:00:00.000Z', nossa: false },
    { id: 'm2', texto: 'Olá!', quando: '2026-12-29T09:05:00.000Z', nossa: true }
  ],
  respondaAte: '2026-12-30T09:00:00.000Z',
  janelaAberta: true,
  situacao: 'respondido',
  jaELead: false,
  ...over
});

describe('itens da caixa', () => {
  it('põe o comentário antes das respostas dele', () => {
    const item = fromComment(comment({ respostas: [{ id: '2', autor: 'intercert', texto: 'Oi, Ana', quando: null, nossa: true }] }));
    expect(item.mensagens.map((m) => m.id)).toEqual(['1', '2']);
    expect(item.contexto).toEqual(['Legenda do post: Certificado digital']);
  });

  it('responde à última mensagem da pessoa e respeita a janela do Direct', () => {
    const item = fromConversation(conversation({ janelaAberta: false }));
    expect(item.texto).toBe('Oi');
    expect(item.chave).toBe('c1:m2');
    expect(item.podeResponder).toBe(false);
    expect(item.contexto).toEqual(['Pessoa: Oi', 'Empresa: Olá!']);
  });

  it('não trata "sem nome" como usuário', () => {
    expect(fromConversation(conversation({ pessoa: 'sem nome' })).autor).toBe('');
  });

  it('mantém o item aberto na lista de pendentes', () => {
    const items = [fromComment(comment()), fromComment(comment({ id: '2', situacao: 'respondido' })), fromComment(comment({ id: '3', situacao: 'marcado' }))];
    expect(visibleItems(items, 'pendente', null).map((i) => i.id)).toEqual(['1']);
    expect(visibleItems(items, 'pendente', '2').map((i) => i.id)).toEqual(['1', '2']);
    expect(visibleItems(items, 'todos', null)).toHaveLength(3);
  });
});

describe('textos da caixa', () => {
  it('separa o passo a passo do aviso', () => {
    expect(splitNotice('Falta a permissão x. Como adicionar: gere um token.')).toEqual({ resumo: 'Falta a permissão x.', comoResolver: 'gere um token.' });
    expect(splitNotice('Sem conexão.')).toEqual({ resumo: 'Sem conexão.', comoResolver: '' });
  });

  it('encurta o tempo', () => {
    const now = new Date('2026-12-29T12:00:00.000Z').getTime();
    expect(formatAgo('2026-12-29T11:59:40.000Z', now)).toBe('agora');
    expect(formatAgo('2026-12-29T11:48:00.000Z', now)).toBe('12 min');
    expect(formatAgo('2026-12-29T09:00:00.000Z', now)).toBe('3 h');
    expect(formatAgo('2026-12-27T09:00:00.000Z', now)).toBe('2 d');
    expect(formatAgo('2026-12-01T12:00:00.000Z', now)).toBe('01/12');
    expect(formatAgo(null, now)).toBe('');
  });
});
