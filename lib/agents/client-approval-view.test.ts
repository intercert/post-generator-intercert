import { describe, expect, it } from 'vitest';
import type { ClientLinkStatus } from '@/lib/agents/client-approval';
import { answeredBy, canSendToClient, clientBadge, splitHashtags, taskIdOf, validityLabel } from '@/lib/agents/client-approval-view';
import { withClientStatus, type InboxItem } from '@/lib/agents/inbox';

const status = (over: Partial<ClientLinkStatus>): ClientLinkStatus => ({
  estado: 'aguardando',
  criadoEm: '2026-12-17T12:00:00.000Z',
  expiraEm: '2026-12-24T12:00:00.000Z',
  respondidoEm: null,
  nomeCliente: null,
  comentario: null,
  ...over
});

describe('selo do cliente', () => {
  it('aprovou, pediu ajustes (com o comentário), aguardando e vencido', () => {
    expect(clientBadge(status({ estado: 'aprovado' }))).toEqual({ tom: 'ok', texto: 'Cliente aprovou' });
    expect(clientBadge(status({ estado: 'ajustes', comentario: 'Troque a foto da capa.' }))).toEqual({ tom: 'ajustes', texto: 'Cliente pediu ajustes: Troque a foto da capa.' });
    expect(clientBadge(status({ estado: 'ajustes' }))?.texto).toBe('Cliente pediu ajustes');
    expect(clientBadge(status({ estado: 'aguardando' }))).toEqual({ tom: 'espera', texto: 'Aguardando o cliente' });
    expect(clientBadge(status({ estado: 'expirado' }))?.tom).toBe('neutro');
  });

  it('link cancelado ou sem link não mostra selo', () => {
    expect(clientBadge(status({ estado: 'cancelado' }))).toBeNull();
    expect(clientBadge(null)).toBeNull();
    expect(clientBadge(undefined)).toBeNull();
  });

  it('comentário longo é cortado no cartão', () => {
    const badge = clientBadge(status({ estado: 'ajustes', comentario: 'palavra '.repeat(60) }));
    expect(badge?.texto.length).toBeLessThanOrEqual('Cliente pediu ajustes: '.length + 80);
    expect(badge?.texto.endsWith('…')).toBe(true);
  });

  it('textos da gaveta', () => {
    expect(validityLabel('2026-12-24T12:00:00.000Z')).toMatch(/^Vale até \d{2}\/12\.$/);
    expect(answeredBy({ nomeCliente: 'Maria', respondidoEm: '2026-12-18T12:00:00.000Z' })).toMatch(/^Maria, em \d{2}\/12$/);
    expect(answeredBy({ nomeCliente: null, respondidoEm: null })).toBe('O cliente');
  });
});

describe('quem pode ir ao cliente', () => {
  it('só arte e post de tarefa; pauta, revisão, plano e sugestão não', () => {
    expect(canSendToClient({ origem: 'tarefa', tipo: 'arte' })).toBe(true);
    expect(canSendToClient({ origem: 'tarefa', tipo: 'post' })).toBe(true);
    for (const tipo of ['pauta', 'revisao', 'plano', 'publicacao', 'analise'] as const) expect(canSendToClient({ origem: 'tarefa', tipo })).toBe(false);
    expect(canSendToClient({ origem: 'sugestao', tipo: 'pauta' })).toBe(false);
  });

  it('o id da tarefa sai do id do item', () => {
    expect(taskIdOf({ id: 'tarefa:abc', origem: 'tarefa' })).toBe('abc');
    expect(taskIdOf({ id: 'sugestao:abc', origem: 'sugestao' })).toBeNull();
  });
});

describe('withClientStatus', () => {
  const item = (id: string, origem: 'tarefa' | 'sugestao'): InboxItem =>
    ({ id: `${origem}:${id}`, origem, agente: 'redator', agenteNome: 'Redator', tipo: 'post', tipoRotulo: 'Post', titulo: 't', resumo: 'r', conteudo: { campos: [], revisao: null, justificativa: null }, editavel: null, criadoEm: '2026-12-17T12:00:00.000Z', href: null }) as InboxItem;

  it('põe o estado só nas tarefas que têm link e não mexe nas outras', () => {
    const out = withClientStatus([item('a', 'tarefa'), item('b', 'tarefa'), item('a', 'sugestao')], { a: status({ estado: 'aprovado' }) });
    expect(out[0].cliente?.estado).toBe('aprovado');
    expect('cliente' in out[1]).toBe(false);
    expect('cliente' in out[2]).toBe(false);
  });
});

describe('splitHashtags', () => {
  it('põe o # e tira repetidas e vazias', () => {
    expect(splitHashtags(['#certificado', 'digital', '##a1', 'Digital', '', 'duas palavras'])).toEqual(['#certificado', '#digital', '#a1']);
  });
});
