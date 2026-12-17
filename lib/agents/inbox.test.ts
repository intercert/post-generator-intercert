import { describe, expect, it } from 'vitest';
import { buildInbox, buildInboxResponse, countByOrigin, facetsOf, filterInbox, parseItemId, suggestionToItem, taskToItem, type TaskRow } from './inbox';
import type { SuggestionRow } from './suggestions';

const task = (over: Partial<TaskRow> = {}): TaskRow => ({
  id: 't1',
  workspaceId: 'ws1',
  requestId: null,
  agent: 'redator',
  kind: 'post',
  titulo: 'Post sobre certificado digital',
  output: { texto: { titulo: 'Seu certificado, sem filas', legenda: 'Renove online em minutos.' }, parecer: { veredito: 'ajustar', pontos: [], parecer: 'Quase lá.' } },
  estado: 'aguardando_aprovacao',
  nota: null,
  decididaEm: null,
  createdAt: new Date('2026-12-17T10:00:00Z'),
  ...over
});

const suggestion = (over: Partial<SuggestionRow> = {}): SuggestionRow => ({
  id: 's1',
  workspaceId: 'ws1',
  agent: 'estrategista',
  date: '2027-01-12',
  slot: 1,
  tema: 'Volta às aulas',
  formato: 'carrossel',
  objetivo: 'Falar com pais e estudantes',
  ocasiao: null,
  justificativa: 'Janeiro é mês de matrículas.',
  status: 'sugerida',
  batchId: 'b1',
  calendarEntryId: null,
  createdAt: new Date('2026-12-17T11:00:00Z'),
  ...over
});

describe('parseItemId', () => {
  it('lê a origem e o id', () => {
    expect(parseItemId('tarefa:abc123')).toEqual({ origem: 'tarefa', id: 'abc123' });
    expect(parseItemId('sugestao:x_y-1')).toEqual({ origem: 'sugestao', id: 'x_y-1' });
  });
  it('recusa o que não tem origem conhecida', () => {
    for (const bad of ['abc', 'outro:abc', 'tarefa:', 'tarefa:a b', 'tarefa:a/b', 42, null, undefined]) expect(parseItemId(bad)).toBeNull();
  });
});

describe('buildInbox', () => {
  it('junta tarefas e sugestões e põe as mais novas primeiro', () => {
    const items = buildInbox(
      [task({ id: 't1', createdAt: new Date('2026-12-17T10:00:00Z') }), task({ id: 't2', createdAt: new Date('2026-12-17T12:00:00Z') })],
      [suggestion({ id: 's1', createdAt: new Date('2026-12-17T11:00:00Z') })]
    );
    expect(items.map((i) => i.id)).toEqual(['tarefa:t2', 'sugestao:s1', 'tarefa:t1']);
  });

  it('o id leva a origem, então tarefa e sugestão com o mesmo id não se confundem', () => {
    const items = buildInbox([task({ id: 'x' })], [suggestion({ id: 'x' })]);
    expect(new Set(items.map((i) => i.id)).size).toBe(2);
  });

  it('só entra o que espera o dono', () => {
    const items = buildInbox(
      [task({ id: 'a', estado: 'aprovada' }), task({ id: 'b', estado: 'recusada' }), task({ id: 'c', estado: 'pendente' }), task({ id: 'd', estado: 'falhou' }), task({ id: 'e' })],
      [suggestion({ id: 'f', status: 'aprovada' }), suggestion({ id: 'g', status: 'recusada' })]
    );
    expect(items.map((i) => i.id)).toEqual(['tarefa:e']);
  });

  it('empate no horário desempata pelo id, sempre na mesma ordem', () => {
    const at = new Date('2026-12-17T10:00:00Z');
    const a = buildInbox([task({ id: 'b', createdAt: at }), task({ id: 'a', createdAt: at })], []);
    const b = buildInbox([task({ id: 'a', createdAt: at }), task({ id: 'b', createdAt: at })], []);
    expect(a.map((i) => i.id)).toEqual(b.map((i) => i.id));
  });

  it('pula tarefa de agente ou tipo que o app não conhece', () => {
    expect(taskToItem(task({ agent: 'fantasma' }))).toBeNull();
    expect(taskToItem(task({ kind: 'desconhecido' }))).toBeNull();
    expect(buildInbox([task({ agent: 'fantasma' })], [])).toEqual([]);
  });
});

describe('itens', () => {
  it('uma tarefa de post mostra texto, resumo com o parecer e o caminho do Criar post', () => {
    const item = taskToItem(task())!;
    expect(item).toMatchObject({ origem: 'tarefa', agente: 'redator', agenteNome: 'Redator', tipo: 'post', tipoRotulo: 'Post', href: '/' });
    expect(item.resumo).toContain('Renove online em minutos.');
    expect(item.resumo).toContain('Revisor: Ajustar');
    expect(item.editavel).toEqual({ tipo: 'post', valores: { titulo: 'Seu certificado, sem filas', legenda: 'Renove online em minutos.' } });
    expect(item.criadoEm).toBe('2026-12-17T10:00:00.000Z');
  });

  it('post com dia no calendário aponta para esse dia', () => {
    const item = taskToItem(task({ output: { texto: { legenda: 'Oi' }, data: '2027-01-12', slot: 2 } }))!;
    expect(item.href).toBe('/?data=2027-01-12&pos=2');
  });

  it('uma sugestão do Estrategista é uma pauta, editável, sem endereço até ser aprovada', () => {
    const item = suggestionToItem(suggestion());
    expect(item).toMatchObject({ origem: 'sugestao', agente: 'estrategista', tipo: 'pauta', tipoRotulo: 'Pauta', titulo: 'Volta às aulas', href: null });
    expect(item.conteudo.justificativa).toBe('Janeiro é mês de matrículas.');
    expect(item.conteudo.campos.map((c) => c.rotulo)).toEqual(['Dia', 'Formato', 'Objetivo']);
    expect(item.resumo).toContain('Carrossel');
    expect(item.editavel).toEqual({ tipo: 'sugestao', valores: { tema: 'Volta às aulas', formato: 'carrossel', objetivo: 'Falar com pais e estudantes', date: '2027-01-12' } });
  });

  it('nenhum item traz campo de chave ou token', () => {
    const text = JSON.stringify(buildInbox([task()], [suggestion()]));
    expect(text).not.toMatch(/api[_-]?key|token|secret|senha/i);
  });
});

describe('filtros e contagens', () => {
  const all = buildInbox(
    [task({ id: 'p1' }), task({ id: 'p2', agent: 'diretor-de-arte' }), task({ id: 'r1', agent: 'revisor-de-marca', kind: 'revisao', output: { veredito: 'ok', pontos: [], parecer: '' } })],
    [suggestion({ id: 's1' }), suggestion({ id: 's2' })]
  );

  it('filtra por agente e por tipo, e os dois juntos', () => {
    expect(filterInbox(all, { agente: 'estrategista' }).map((i) => i.id).sort()).toEqual(['sugestao:s1', 'sugestao:s2']);
    expect(filterInbox(all, { tipo: 'post' })).toHaveLength(2);
    expect(filterInbox(all, { tipo: 'pauta' })).toHaveLength(2);
    expect(filterInbox(all, { agente: 'redator', tipo: 'post' }).map((i) => i.id)).toEqual(['tarefa:p1']);
    expect(filterInbox(all, { agente: 'redator', tipo: 'pauta' })).toEqual([]);
    expect(filterInbox(all, {})).toHaveLength(5);
  });

  it('conta por origem', () => {
    expect(countByOrigin(all)).toEqual({ tarefa: 3, sugestao: 2 });
  });

  it('os filtros da tela listam só quem tem item, na ordem do elenco', () => {
    const f = facetsOf(all);
    expect(f.agentes.map((a) => a.id)).toEqual(['estrategista', 'redator', 'diretor-de-arte', 'revisor-de-marca']);
    expect(f.tipos.map((t) => [t.id, t.total])).toEqual([['pauta', 2], ['post', 2], ['revisao', 1]]);
  });

  it('a resposta filtra os itens mas conta a caixa toda', () => {
    const r = buildInboxResponse(all, { tipo: 'revisao' });
    expect(r.itens).toHaveLength(1);
    expect(r.total).toBe(5);
    expect(r.porOrigem).toEqual({ tarefa: 3, sugestao: 2 });
  });
});
