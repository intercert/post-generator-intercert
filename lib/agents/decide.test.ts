// Decidir a caixa: tarefa muda de estado (409 se já decidida), sugestão delega à regra do Estrategista (dia cheio incluído),
// o lote exige confirmação e tipo único, e nada aqui publica ou agenda (AD-8). Repositórios em memória, sem banco.
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import type { CalendarEntry } from '@/lib/calendar';
import { aprovar, applyPostEdit, decideBatch, parseBatch, parseMotivo, parsePostEdit, recusar, type DecideDeps, type TaskDecisionData, type TaskRepo } from './decide';
import type { TaskRow } from './inbox';
import type { SuggestionRepo, SuggestionRow } from './suggestions';

const WS = 'ws1';
const NOW = new Date('2026-12-17T15:00:00Z');

const task = (over: Partial<TaskRow> = {}): TaskRow => ({
  id: 't1',
  workspaceId: WS,
  requestId: null,
  agent: 'redator',
  kind: 'post',
  titulo: 'Post de janeiro',
  output: { texto: { titulo: 'Título', legenda: 'Legenda' } },
  estado: 'aguardando_aprovacao',
  nota: null,
  decididaEm: null,
  createdAt: new Date('2026-12-17T10:00:00Z'),
  ...over
});

const sug = (over: Partial<SuggestionRow> = {}): SuggestionRow => ({
  id: 's1',
  workspaceId: WS,
  agent: 'estrategista',
  date: '2027-01-12',
  slot: 1,
  tema: 'Volta às aulas',
  formato: 'feed',
  objetivo: 'Falar com estudantes',
  ocasiao: null,
  justificativa: 'Mês de matrículas.',
  status: 'sugerida',
  batchId: 'b1',
  calendarEntryId: null,
  createdAt: new Date('2026-12-17T11:00:00Z'),
  ...over
});

function memory(tasks: TaskRow[] = [], suggestions: SuggestionRow[] = [], entries: Array<CalendarEntry & { workspaceId: string }> = []) {
  const state = { tasks, suggestions, entries, writes: { post: 0, publication: 0, schedule: 0 }, decideCalls: [] as TaskDecisionData[] };
  const taskRepo: TaskRepo = {
    async find(ws, id) {
      return state.tasks.find((t) => t.id === id && t.workspaceId === ws) ?? null;
    },
    async decide(ws, id, data) {
      state.decideCalls.push(data);
      const found = state.tasks.find((t) => t.id === id && t.workspaceId === ws && t.estado === 'aguardando_aprovacao');
      if (!found) return null;
      Object.assign(found, { estado: data.estado, nota: data.nota, decididaEm: data.decididaEm, ...(data.output !== undefined ? { output: data.output } : {}) });
      return found;
    }
  };
  const suggestionRepo: SuggestionRepo = {
    async find(ws, id) {
      return state.suggestions.find((r) => r.id === id && r.workspaceId === ws) ?? null;
    },
    async takenSlots(ws, date) {
      return state.entries.filter((e) => e.workspaceId === ws && e.date === date).map((e) => e.slot);
    },
    async approve(ws, found, entry, edit) {
      const entryId = `e-${entry.date}-${entry.slot}`;
      state.entries.push({ ...entry, workspaceId: ws });
      const updated: SuggestionRow = { ...found, status: 'aprovada', calendarEntryId: entryId, slot: entry.slot, ...(edit ?? {}) };
      state.suggestions = state.suggestions.map((r) => (r.id === found.id ? updated : r));
      return { entryId, row: updated };
    },
    async refuse(ws, id) {
      const found = state.suggestions.find((r) => r.id === id && r.workspaceId === ws)!;
      const updated: SuggestionRow = { ...found, status: 'recusada' };
      state.suggestions = state.suggestions.map((r) => (r.id === id ? updated : r));
      return updated;
    }
  };
  const deps: DecideDeps = { tasks: taskRepo, suggestions: suggestionRepo, now: () => NOW };
  return { state, deps };
}

const fail = async (p: Promise<unknown>): Promise<ApiError> => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    return e as ApiError;
  }
  throw new Error('deveria ter falhado');
};

describe('aprovar uma tarefa', () => {
  it('muda para aprovada, grava quando foi decidida e não deixa nota', async () => {
    const { state, deps } = memory([task()]);
    const r = await aprovar(deps, WS, 'tarefa:t1');
    expect(r).toEqual({ id: 'tarefa:t1', origem: 'tarefa', estado: 'aprovada', href: '/' });
    expect(state.tasks[0]).toMatchObject({ estado: 'aprovada', nota: null, decididaEm: NOW });
  });

  it('um post aprovado oferece o Criar post, no dia do calendário quando há', async () => {
    const { deps } = memory([task({ output: { texto: { legenda: 'x' }, data: '2027-01-12', slot: 2 } })]);
    expect((await aprovar(deps, WS, 'tarefa:t1')).href).toBe('/?data=2027-01-12&pos=2');
  });

  it('outros tipos aprovados não têm para onde abrir', async () => {
    const { deps } = memory([task({ kind: 'revisao', output: { veredito: 'ok', pontos: [] } })]);
    expect((await aprovar(deps, WS, 'tarefa:t1')).href).toBeNull();
  });

  it('já decidida: 409 e nada muda', async () => {
    for (const estado of ['aprovada', 'recusada'] as const) {
      const { state, deps } = memory([task({ estado, decididaEm: new Date('2026-12-16T00:00:00Z') })]);
      const e = await fail(aprovar(deps, WS, 'tarefa:t1'));
      expect(e.status).toBe(409);
      expect(e.message).toContain(estado === 'aprovada' ? 'já foi aprovada' : 'já foi recusada');
      expect(state.decideCalls).toHaveLength(0);
    }
  });

  it('tarefa que nem chegou a ficar pronta não é decidida: 409', async () => {
    const { deps } = memory([task({ estado: 'em_andamento' })]);
    expect((await fail(aprovar(deps, WS, 'tarefa:t1'))).status).toBe(409);
  });

  it('decisão que chegou junto com outra (gravação recusada pelo banco): 409', async () => {
    const { state, deps } = memory([task()]);
    state.tasks[0].estado = 'aguardando_aprovacao';
    const racing: DecideDeps = { ...deps, tasks: { ...deps.tasks, decide: async () => null } };
    expect((await fail(aprovar(racing, WS, 'tarefa:t1'))).status).toBe(409);
  });

  it('não existe, ou é de outra empresa: 404', async () => {
    const { deps } = memory([task({ workspaceId: 'outra' })]);
    expect((await fail(aprovar(deps, WS, 'tarefa:t1'))).status).toBe(404);
    expect((await fail(aprovar(deps, WS, 'tarefa:nao-existe'))).status).toBe(404);
  });

  it('id sem origem ou malformado: 400', async () => {
    const { deps } = memory([task()]);
    for (const bad of ['t1', 'post:t1', '', null]) expect((await fail(aprovar(deps, WS, bad))).status).toBe(400);
  });

  it('editar e aprovar troca o texto do post e guarda o resto do output', async () => {
    const { state, deps } = memory([task({ output: { texto: { titulo: 'A', legenda: 'B', cta: 'C' }, parecer: { veredito: 'ok', pontos: [] } } })]);
    await aprovar(deps, WS, 'tarefa:t1', { legenda: '  Legenda nova  ' });
    expect(state.tasks[0].output).toEqual({ texto: { titulo: 'A', legenda: 'Legenda nova', cta: 'C' }, parecer: { veredito: 'ok', pontos: [] } });
    expect(state.tasks[0].estado).toBe('aprovada');
  });

  it('só o post se edita; edição vazia ou sem campo: 400 e nada muda', async () => {
    const a = memory([task({ kind: 'plano', output: { x: 1 } })]);
    expect((await fail(aprovar(a.deps, WS, 'tarefa:t1', { legenda: 'x' }))).status).toBe(400);
    const b = memory([task()]);
    for (const bad of [{ legenda: '   ' }, { titulo: '' }, {}, 'texto']) expect((await fail(aprovar(b.deps, WS, 'tarefa:t1', bad))).status).toBe(400);
    expect(b.state.tasks[0].estado).toBe('aguardando_aprovacao');
  });
});

describe('recusar uma tarefa', () => {
  it('muda para recusada e guarda o motivo aparado', async () => {
    const { state, deps } = memory([task()]);
    const r = await recusar(deps, WS, 'tarefa:t1', '  Tom formal demais \n\n para a marca ');
    expect(r).toMatchObject({ estado: 'recusada', href: null });
    expect(state.tasks[0]).toMatchObject({ estado: 'recusada', nota: 'Tom formal demais para a marca', decididaEm: NOW });
  });

  it('o motivo é opcional e tem tamanho máximo', async () => {
    const a = memory([task()]);
    await recusar(a.deps, WS, 'tarefa:t1');
    expect(a.state.tasks[0].nota).toBeNull();
    expect(parseMotivo('x'.repeat(900))).toHaveLength(500);
    expect(parseMotivo(42)).toBeNull();
  });

  it('já decidida: 409', async () => {
    const { deps } = memory([task({ estado: 'recusada' })]);
    expect((await fail(recusar(deps, WS, 'tarefa:t1'))).status).toBe(409);
  });
});

describe('sugestão do Estrategista: delega à regra existente', () => {
  it('aprovar cria só o rascunho no calendário e oferece o dia no Criar post', async () => {
    const { state, deps } = memory([], [sug()]);
    const r = await aprovar(deps, WS, 'sugestao:s1');
    expect(r).toEqual({ id: 'sugestao:s1', origem: 'sugestao', estado: 'aprovada', href: '/?data=2027-01-12&pos=1' });
    expect(state.entries).toHaveLength(1);
    expect(state.entries[0]).toMatchObject({ date: '2027-01-12', status: 'pendente' });
    expect(state.writes).toEqual({ post: 0, publication: 0, schedule: 0 });
  });

  it('editar e aprovar usa a edição (tema, formato, objetivo e dia)', async () => {
    const { state, deps } = memory([], [sug()]);
    const r = await aprovar(deps, WS, 'sugestao:s1', { tema: 'Outro tema', formato: 'reel', objetivo: 'Outro objetivo', date: '2027-01-20' });
    expect(r.href).toBe('/?data=2027-01-20&pos=1');
    expect(state.entries[0]).toMatchObject({ date: '2027-01-20', objetivo: 'Outro objetivo' });
    expect(state.suggestions[0]).toMatchObject({ tema: 'Outro tema', formato: 'reel', status: 'aprovada' });
  });

  it('edição inválida: 400', async () => {
    const { deps } = memory([], [sug()]);
    expect((await fail(aprovar(deps, WS, 'sugestao:s1', { tema: '', formato: 'feed', objetivo: 'x', date: '2027-01-20' }))).status).toBe(400);
  });

  it('dia ocupado: 409 com a frase da regra, e a sugestão continua esperando', async () => {
    const busy = (slot: 1 | 2) => ({ workspaceId: WS, date: '2027-01-12', slot, ocasioes: ['Já planejado'], objetivo: '', detalhes: '', status: 'pendente' as const });
    const { state, deps } = memory([], [sug()], [busy(1), busy(2)]);
    const e = await fail(aprovar(deps, WS, 'sugestao:s1'));
    expect(e.status).toBe(409);
    expect(e.message).toContain('já tem 2 posts no calendário');
    expect(state.suggestions[0].status).toBe('sugerida');
    expect(state.entries).toHaveLength(2);
  });

  it('já decidida: 409; inexistente: 404', async () => {
    const { deps } = memory([], [sug({ status: 'aprovada' })]);
    expect((await fail(aprovar(deps, WS, 'sugestao:s1'))).status).toBe(409);
    expect((await fail(aprovar(deps, WS, 'sugestao:zzz'))).status).toBe(404);
  });

  it('recusar não cria nada no calendário', async () => {
    const { state, deps } = memory([], [sug()]);
    const r = await recusar(deps, WS, 'sugestao:s1', 'Não combina');
    expect(r).toMatchObject({ estado: 'recusada', href: null });
    expect(state.entries).toHaveLength(0);
    expect(state.suggestions[0].status).toBe('recusada');
  });
});

describe('edição do post', () => {
  it('aplica onde o agente guardou o texto', () => {
    expect(applyPostEdit({ texto: { legenda: 'a' } }, { legenda: 'b' })).toEqual({ texto: { legenda: 'b' } });
    expect(applyPostEdit({ rascunho: { titulo: 'a' } }, { titulo: 'b' })).toEqual({ rascunho: { titulo: 'b' } });
    expect(applyPostEdit({ titulo: 'a', legenda: 'x' }, { titulo: 'b' })).toEqual({ titulo: 'b', legenda: 'x' });
    expect(applyPostEdit(null, { legenda: 'b' })).toEqual({ texto: { legenda: 'b' } });
  });
  it('limita os tamanhos', () => {
    expect(parsePostEdit({ titulo: 'x'.repeat(500), legenda: 'y'.repeat(5000) })).toEqual({ titulo: 'x'.repeat(200), legenda: 'y'.repeat(2200) });
  });
});

describe('lote', () => {
  const body = (over: Record<string, unknown> = {}) => ({ acao: 'aprovar', ids: ['tarefa:t1', 'tarefa:t2'], confirmar: true, ...over });

  it('sem confirmação, vazio, repetido ou grande demais: 400', () => {
    for (const bad of [body({ confirmar: undefined }), body({ confirmar: 'sim' }), body({ ids: [] }), body({ ids: 'tarefa:t1' }), body({ ids: ['tarefa:t1', 'tarefa:t1'] }), body({ ids: ['x'] }), body({ acao: 'apagar' }), body({ ids: Array.from({ length: 51 }, (_, i) => `tarefa:t${i}`) })]) {
      expect(() => parseBatch(bad)).toThrow(ApiError);
    }
  });

  it('aprova só os selecionados, do mesmo tipo', async () => {
    const { state, deps } = memory([task({ id: 't1' }), task({ id: 't2' }), task({ id: 't3' })]);
    const results = await decideBatch(deps, WS, parseBatch(body()));
    expect(results.map((r) => [r.id, r.ok, r.estado])).toEqual([['tarefa:t1', true, 'aprovada'], ['tarefa:t2', true, 'aprovada']]);
    expect(state.tasks.map((t) => t.estado)).toEqual(['aprovada', 'aprovada', 'aguardando_aprovacao']);
  });

  it('tipos misturados: 400 antes de mudar qualquer coisa', async () => {
    const { state, deps } = memory([task({ id: 't1' }), task({ id: 't2', kind: 'revisao', output: { veredito: 'ok', pontos: [] } })]);
    expect((await fail(decideBatch(deps, WS, parseBatch(body())))).status).toBe(400);
    expect(state.decideCalls).toHaveLength(0);
    expect(state.tasks.every((t) => t.estado === 'aguardando_aprovacao')).toBe(true);
  });

  it('tarefa de pauta e sugestão (também pauta) cabem no mesmo lote', async () => {
    const { deps } = memory([task({ id: 't1', kind: 'pauta', output: { propostas: [] } })], [sug()]);
    const results = await decideBatch(deps, WS, parseBatch(body({ ids: ['tarefa:t1', 'sugestao:s1'] })));
    expect(results.every((r) => r.ok)).toBe(true);
  });

  it('um item já decidido não derruba os outros', async () => {
    const { deps } = memory([task({ id: 't1', estado: 'aprovada' }), task({ id: 't2' })]);
    const results = await decideBatch(deps, WS, parseBatch(body()));
    expect(results[0]).toMatchObject({ id: 'tarefa:t1', ok: false, status: 409 });
    expect(results[1]).toMatchObject({ id: 'tarefa:t2', ok: true });
  });

  it('item que não existe vira resultado 404, não erro do lote', async () => {
    const { deps } = memory([task({ id: 't1' })]);
    const results = await decideBatch(deps, WS, parseBatch(body()));
    expect(results.map((r) => r.status ?? 200)).toEqual([200, 404]);
  });

  it('duas sugestões para o mesmo dia: a segunda cai na outra vaga, a terceira dá 409', async () => {
    const { state, deps } = memory([], [sug({ id: 's1' }), sug({ id: 's2' }), sug({ id: 's3' })]);
    const results = await decideBatch(deps, WS, parseBatch(body({ ids: ['sugestao:s1', 'sugestao:s2', 'sugestao:s3'] })));
    expect(results.map((r) => r.ok)).toEqual([true, true, false]);
    expect(results[2].status).toBe(409);
    expect(state.entries).toHaveLength(2);
  });

  it('recusar em lote guarda o mesmo motivo em cada tarefa', async () => {
    const { state, deps } = memory([task({ id: 't1' }), task({ id: 't2' })]);
    await decideBatch(deps, WS, parseBatch(body({ acao: 'recusar', motivo: 'Fora da pauta' })));
    expect(state.tasks.map((t) => [t.estado, t.nota])).toEqual([['recusada', 'Fora da pauta'], ['recusada', 'Fora da pauta']]);
  });

  it('erro que não é do app sobe (não vira resultado em silêncio)', async () => {
    const { deps } = memory([task({ id: 't1' }), task({ id: 't2' })]);
    const boom: DecideDeps = { ...deps, tasks: { ...deps.tasks, decide: vi.fn().mockRejectedValue(new Error('banco caiu')) } };
    await expect(decideBatch(boom, WS, parseBatch(body()))).rejects.toThrow('banco caiu');
  });
});
