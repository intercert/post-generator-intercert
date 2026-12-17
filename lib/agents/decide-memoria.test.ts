// O gancho da memória em `decide`: recusar com motivo propõe uma lição DESLIGADA (nunca ativa), só depois da recusa gravada,
// e uma falha da memória nunca derruba a recusa. Repositórios em memória, sem banco, rede nem chave de API.
import { describe, expect, it, vi } from 'vitest';
import { aprovar, decideBatch, recusar, type DecideDeps, type TaskRepo } from './decide';
import type { TaskRow } from './inbox';
import type { MemoryRepo } from './memory';
import { testMemoryRepo } from './memory-test-repo';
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

function setup(tasks: TaskRow[], suggestions: SuggestionRow[] = [], memory: MemoryRepo | null = testMemoryRepo()) {
  const log: string[] = [];
  const state = { tasks, suggestions };
  const taskRepo: TaskRepo = {
    async find(ws, id) {
      return state.tasks.find((t) => t.id === id && t.workspaceId === ws) ?? null;
    },
    async decide(ws, id, data) {
      const found = state.tasks.find((t) => t.id === id && t.workspaceId === ws && t.estado === 'aguardando_aprovacao');
      if (!found) return null;
      Object.assign(found, { estado: data.estado, nota: data.nota, decididaEm: data.decididaEm });
      log.push('recusa gravada');
      return found;
    }
  };
  const suggestionRepo: SuggestionRepo = {
    async find(ws, id) {
      return state.suggestions.find((r) => r.id === id && r.workspaceId === ws) ?? null;
    },
    async takenSlots() {
      return [];
    },
    async approve() {
      throw new Error('não deve aprovar');
    },
    async refuse(ws, id) {
      const found = state.suggestions.find((r) => r.id === id && r.workspaceId === ws)!;
      found.status = 'recusada';
      log.push('sugestão recusada');
      return found;
    }
  };
  const deps: DecideDeps = { tasks: taskRepo, suggestions: suggestionRepo, ...(memory ? { memory } : {}), now: () => NOW };
  return { deps, state, log, memory };
}

describe('recusar com motivo propõe uma lição', () => {
  it('post recusado grava a proposta DESLIGADA, com origem recusa', async () => {
    const { deps, memory } = setup([task()]);
    await recusar(deps, WS, 'tarefa:t1', 'Muito informal para o nosso público');
    const rows = (memory as ReturnType<typeof testMemoryRepo>).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ workspaceId: WS, tipo: 'evitar', origem: 'recusa', ativo: false, texto: 'Muito informal para o nosso público' });
  });
  it('arte recusada também; pauta, revisão e plano não', async () => {
    const { deps, memory } = setup([task({ id: 'a', kind: 'arte' }), task({ id: 'b', kind: 'pauta' }), task({ id: 'c', kind: 'revisao' }), task({ id: 'd', kind: 'plano' })]);
    for (const id of ['a', 'b', 'c', 'd']) await recusar(deps, WS, `tarefa:${id}`, 'Fundo escuro demais para a marca');
    expect((memory as ReturnType<typeof testMemoryRepo>).rows).toHaveLength(1);
  });
  it('sugestão do Estrategista recusada com motivo também ensina', async () => {
    const { deps, memory } = setup([], [sug()]);
    await recusar(deps, WS, 'sugestao:s1', 'Prefiro temas de saúde financeira');
    const rows = (memory as ReturnType<typeof testMemoryRepo>).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tipo: 'preferencia', ativo: false, origem: 'recusa' });
  });
  it('sem motivo, motivo curto ou duplicado: nada é proposto, e a recusa vale do mesmo jeito', async () => {
    const { deps, memory, state } = setup([task({ id: 'a' }), task({ id: 'b' }), task({ id: 'c' })]);
    await recusar(deps, WS, 'tarefa:a');
    await recusar(deps, WS, 'tarefa:b', 'feio');
    await recusar(deps, WS, 'tarefa:c', '   ');
    expect((memory as ReturnType<typeof testMemoryRepo>).rows).toHaveLength(0);
    expect(state.tasks.every((t) => t.estado === 'recusada')).toBe(true);
  });
  it('só depois de a recusa estar gravada', async () => {
    const { deps, log } = setup([task()]);
    const memory = deps.memory!;
    const create = memory.create.bind(memory);
    deps.memory = { ...memory, create: async (ws, data) => (log.push('proposta gravada'), create(ws, data)), list: memory.list.bind(memory) } as MemoryRepo;
    await recusar(deps, WS, 'tarefa:t1', 'Muito informal para o nosso público');
    expect(log).toEqual(['recusa gravada', 'proposta gravada']);
  });
  it('um erro da memória NÃO derruba a recusa', async () => {
    const broken: MemoryRepo = {
      list: vi.fn().mockRejectedValue(new Error('banco fora do ar')),
      find: vi.fn(),
      create: vi.fn().mockRejectedValue(new Error('banco fora do ar')),
      update: vi.fn(),
      remove: vi.fn()
    };
    const { deps, state } = setup([task(), task({ id: 't2' })], [sug()], broken);
    const r = await recusar(deps, WS, 'tarefa:t1', 'Muito informal para o nosso público');
    expect(r).toMatchObject({ estado: 'recusada', origem: 'tarefa' });
    expect(state.tasks[0].estado).toBe('recusada');
    const s = await recusar(deps, WS, 'sugestao:s1', 'Prefiro temas de saúde financeira');
    expect(s.estado).toBe('recusada');
  });
  it('sem memória nas dependências, tudo segue como antes', async () => {
    const { deps } = setup([task()], [], null);
    expect(deps.memory).toBeUndefined();
    expect((await recusar(deps, WS, 'tarefa:t1', 'Muito informal para o nosso público')).estado).toBe('recusada');
  });
  it('aprovar nunca propõe lição', async () => {
    const { deps, memory } = setup([task()]);
    await aprovar(deps, WS, 'tarefa:t1');
    expect((memory as ReturnType<typeof testMemoryRepo>).rows).toHaveLength(0);
  });
  it('uma tarefa já decidida (409) não propõe nada', async () => {
    const { deps, memory } = setup([task({ estado: 'aprovada' })]);
    await expect(recusar(deps, WS, 'tarefa:t1', 'Muito informal para o nosso público')).rejects.toMatchObject({ status: 409 });
    expect((memory as ReturnType<typeof testMemoryRepo>).rows).toHaveLength(0);
  });
  it('em lote, o mesmo motivo vira uma proposta só', async () => {
    const { deps, memory } = setup([task({ id: 'a' }), task({ id: 'b' })]);
    const results = await decideBatch(deps, WS, { acao: 'recusar', ids: ['tarefa:a', 'tarefa:b'], motivo: 'Muito informal para o nosso público' });
    expect(results.every((r) => r.ok)).toBe(true);
    expect((memory as ReturnType<typeof testMemoryRepo>).rows).toHaveLength(1);
  });
});
