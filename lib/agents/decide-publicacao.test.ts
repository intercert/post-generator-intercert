// O ramo `publicacao` de decide.ts: aprovar (o clique do dono) chama o agendador existente com o horário do plano ou o editado;
// se o fluxo recusa, a tarefa fica aguardando e nada é gravado; recusar só muda o estado. Tudo simulado: sem banco, rede ou Meta.
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { aprovar, decideBatch, parsePublicationEdit, recusar, type DecideDeps, type PublicationScheduler, type TaskDecisionData, type TaskRepo } from './decide';
import type { TaskRow } from './inbox';
import type { SuggestionRepo } from './suggestions';

const WS = 'ws1';
const NOW = new Date('2026-12-17T15:00:00Z');
const PLAN = { date: '2026-12-18', slot: 1, quando: '2026-12-18T12:00:00-03:00', motivo: 'Sem histórico suficiente.' };

const task = (over: Partial<TaskRow> = {}): TaskRow => ({
  id: 'p1',
  workspaceId: WS,
  requestId: null,
  agent: 'gerente-de-publicacao',
  kind: 'publicacao',
  titulo: 'Publicar o post de 18 de dezembro',
  output: PLAN,
  estado: 'aguardando_aprovacao',
  nota: null,
  decididaEm: null,
  createdAt: new Date('2026-12-17T10:00:00Z'),
  ...over
});

function setup(rows: TaskRow[], opts: { scheduleError?: unknown; race?: boolean; scheduler?: boolean } = {}) {
  const state = { rows, decided: [] as TaskDecisionData[], scheduled: [] as Array<{ ws: string; date: string; slot: number; quando: string }>, undone: [] as string[] };
  const tasks: TaskRepo = {
    async find(ws, id) {
      return state.rows.find((t) => t.id === id && t.workspaceId === ws) ?? null;
    },
    async decide(ws, id, data) {
      state.decided.push(data);
      if (opts.race) return null;
      const found = state.rows.find((t) => t.id === id && t.workspaceId === ws && t.estado === 'aguardando_aprovacao');
      if (!found) return null;
      Object.assign(found, { estado: data.estado, nota: data.nota, decididaEm: data.decididaEm, ...(data.output !== undefined ? { output: data.output } : {}) });
      return found;
    }
  };
  const scheduler: PublicationScheduler = {
    async agendar(ws, args) {
      state.scheduled.push({ ws, ...args });
      if (opts.scheduleError) throw opts.scheduleError;
      return { id: 'pub1', agendadaPara: args.quando };
    },
    async desfazer(_ws, id) {
      state.undone.push(id);
    }
  };
  const suggestions = { find: vi.fn(async () => null), approve: vi.fn(), refuse: vi.fn(), takenSlots: vi.fn() } as unknown as SuggestionRepo;
  const deps: DecideDeps = { tasks, suggestions, ...(opts.scheduler === false ? {} : { publicacao: scheduler }), now: () => NOW };
  return { state, deps, suggestions };
}

describe('aprovar um plano de publicação', () => {
  it('chama o agendador com o horário do plano e a tarefa vira aprovada', async () => {
    const { state, deps } = setup([task()]);
    const r = await aprovar(deps, WS, 'tarefa:p1');
    expect(r).toMatchObject({ id: 'tarefa:p1', origem: 'tarefa', estado: 'aprovada', href: null });
    expect(state.scheduled).toEqual([{ ws: WS, date: '2026-12-18', slot: 1, quando: '2026-12-18T12:00:00-03:00', story: false }]);
    expect(state.rows[0]).toMatchObject({ estado: 'aprovada', decididaEm: NOW });
    expect(state.decided[0].output).toBeUndefined();
  });

  it('o horário editado pelo dono (campo de data e hora ou ISO com fuso) vale no lugar do plano e fica gravado', async () => {
    const a = setup([task()]);
    await aprovar(a.deps, WS, 'tarefa:p1', { quando: '2026-12-19T09:30' });
    expect(a.state.scheduled[0].quando).toBe('2026-12-19T09:30:00-03:00');
    expect(a.state.rows[0].output).toMatchObject({ ...PLAN, quando: '2026-12-19T09:30:00-03:00' });

    const b = setup([task()]);
    await aprovar(b.deps, WS, 'tarefa:p1', { quando: '2026-12-19T15:00:00Z' });
    expect(b.state.scheduled[0].quando).toBe('2026-12-19T15:00:00Z');
  });

  it('horário editado inválido ou sem fuso: 400, e o agendador nem é chamado', async () => {
    for (const edicao of [{}, { quando: '' }, { quando: 'amanhã' }, { quando: '2026-12-19T09:30:00' }, 'texto', { titulo: 'x' }]) {
      const { state, deps } = setup([task()]);
      await expect(aprovar(deps, WS, 'tarefa:p1', edicao)).rejects.toMatchObject({ status: 400 });
      expect(state.scheduled).toHaveLength(0);
      expect(state.rows[0].estado).toBe('aguardando_aprovacao');
    }
    expect(() => parsePublicationEdit({ quando: '2026-12-19T09:30' })).not.toThrow();
  });

  it('o fluxo recusou (conta vencida, horário passado): 422 com o motivo, tarefa aguardando e nada gravado', async () => {
    const motivos = ['A conta do Instagram está vencida. Conecte-a de novo em Ajustes > Instagram.', 'O horário precisa ser pelo menos 5 minutos no futuro. Para publicar já, use "Aprovar e publicar agora".'];
    for (const motivo of motivos) {
      const { state, deps } = setup([task()], { scheduleError: new ApiError(motivo, 400) });
      await expect(aprovar(deps, WS, 'tarefa:p1')).rejects.toMatchObject({ status: 422, message: motivo });
      expect(state.scheduled).toHaveLength(1);
      expect(state.decided).toHaveLength(0);
      expect(state.rows[0]).toMatchObject({ estado: 'aguardando_aprovacao', decididaEm: null, nota: null });
    }
  });

  it('post já agendado ou publicado (409) mantém o status e a tarefa aguardando', async () => {
    const { state, deps } = setup([task()], { scheduleError: new ApiError('Este post já foi publicado ou está sendo publicado agora.', 409) });
    await expect(aprovar(deps, WS, 'tarefa:p1')).rejects.toMatchObject({ status: 409 });
    expect(state.decided).toHaveLength(0);
    expect(state.rows[0].estado).toBe('aguardando_aprovacao');
  });

  it('erro que não é do fluxo (banco caiu) sobe como está e a tarefa não muda', async () => {
    const { state, deps } = setup([task()], { scheduleError: new Error('banco caiu') });
    await expect(aprovar(deps, WS, 'tarefa:p1')).rejects.toThrow('banco caiu');
    expect(state.decided).toHaveLength(0);
  });

  it('outra decisão chegou entre agendar e gravar: desfaz o agendamento e responde 409', async () => {
    const { state, deps } = setup([task()], { race: true });
    await expect(aprovar(deps, WS, 'tarefa:p1')).rejects.toMatchObject({ status: 409 });
    expect(state.undone).toEqual(['pub1']);
  });

  it('sem o agendador montado: 503, nada muda; plano ilegível: 422 sem chamar o agendador', async () => {
    const a = setup([task()], { scheduler: false });
    await expect(aprovar(a.deps, WS, 'tarefa:p1')).rejects.toMatchObject({ status: 503 });
    expect(a.state.decided).toHaveLength(0);
    const b = setup([task({ output: { quando: 'nada' } })]);
    await expect(aprovar(b.deps, WS, 'tarefa:p1')).rejects.toMatchObject({ status: 422 });
    expect(b.state.scheduled).toHaveLength(0);
  });

  it('plano já decidido: 409 sem chamar o agendador (duas vezes seguidas não agenda duas vezes)', async () => {
    const { state, deps } = setup([task()]);
    await aprovar(deps, WS, 'tarefa:p1');
    await expect(aprovar(deps, WS, 'tarefa:p1')).rejects.toMatchObject({ status: 409 });
    expect(state.scheduled).toHaveLength(1);
  });

  it('o plano de outra empresa não existe para esta: 404', async () => {
    const { state, deps } = setup([task({ workspaceId: 'outra' })]);
    await expect(aprovar(deps, WS, 'tarefa:p1')).rejects.toMatchObject({ status: 404 });
    expect(state.scheduled).toHaveLength(0);
  });
});

describe('recusar e o resto não agendam', () => {
  it('recusar só muda o estado e guarda a nota', async () => {
    const { state, deps } = setup([task()]);
    const r = await recusar(deps, WS, 'tarefa:p1', '  Prefiro de   manhã ');
    expect(r).toMatchObject({ estado: 'recusada', href: null });
    expect(state.rows[0]).toMatchObject({ estado: 'recusada', nota: 'Prefiro de manhã' });
    expect(state.scheduled).toHaveLength(0);
  });

  it('aprovar uma tarefa de outro tipo nunca chama o agendador', async () => {
    for (const kind of ['post', 'arte', 'revisao', 'plano', 'pauta']) {
      const { state, deps } = setup([task({ kind, agent: 'redator', output: { texto: { titulo: 'T', legenda: 'L' } } })]);
      await aprovar(deps, WS, 'tarefa:p1');
      expect(state.scheduled).toHaveLength(0);
    }
  });

  it('em lote, cada plano aprovado chama o agendador uma vez, e um que falha não derruba os outros', async () => {
    const a = task({ id: 'a' });
    const b = task({ id: 'b', output: { ...PLAN, date: '2026-12-19' } });
    const { state, deps } = setup([a, b]);
    const original = deps.publicacao!.agendar;
    deps.publicacao!.agendar = async (ws, args) => {
      if (args.date === '2026-12-19') throw new ApiError('A conta do Instagram está vencida. Conecte-a de novo em Ajustes > Instagram.', 400);
      return original(ws, args);
    };
    const results = await decideBatch(deps, WS, { acao: 'aprovar', ids: ['tarefa:a', 'tarefa:b'], motivo: null });
    expect(results).toMatchObject([{ id: 'tarefa:a', ok: true, estado: 'aprovada' }, { id: 'tarefa:b', ok: false, status: 422 }]);
    expect(state.scheduled).toHaveLength(1);
    expect(state.rows[1].estado).toBe('aguardando_aprovacao');
  });

  it('o lote de recusa não agenda nada', async () => {
    const { state, deps } = setup([task({ id: 'a' }), task({ id: 'b' })]);
    await decideBatch(deps, WS, { acao: 'recusar', ids: ['tarefa:a', 'tarefa:b'], motivo: null });
    expect(state.scheduled).toHaveLength(0);
    expect(state.rows.map((r) => r.estado)).toEqual(['recusada', 'recusada']);
  });
});
