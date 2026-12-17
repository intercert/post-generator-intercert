// A decisão de uma tarefa `funil` na caixa de Aprovações: aprovar deixa o funil `aprovado`, recusar o `arquivado` (com o motivo
// e o gancho da memória), nada é enviado à agência e uma corrida perdida desfaz a mudança do funil. Sem banco, rede nem chave.
import { describe, expect, it } from 'vitest';
import { aprovar, decideBatch, recusar, type DecideDeps, type TaskRepo } from './decide';
import type { TaskRow } from './inbox';
import { presentTask } from './inbox-view';
import { planDeterministic } from './funnel';
import { memoryFunnelRepo, type FunnelRepo } from './funnel-repo';
import { funnelTaskOutput } from './funnel-task';
import type { FunnelBrief, FunnelView } from './funnel-types';
import { testMemoryRepo } from './memory-test-repo';
import type { SuggestionRepo } from './suggestions';

const WS = 'ws1';
const NOW = new Date('2026-12-17T15:00:00Z');
const brief: FunnelBrief = { objetivo: 'Captar contatos', tipo: 'leads', oferta: 'Consulta gratuita', duracaoDias: 30, ritmo: 'normal' };

const noSuggestions: SuggestionRepo = {
  async find() {
    return null;
  },
  async takenSlots() {
    return [];
  },
  async approve() {
    throw new Error('não deve aprovar sugestão');
  },
  async refuse() {
    throw new Error('não deve recusar sugestão');
  }
};

async function setup(over: { output?: unknown; estado?: TaskRow['estado']; funnels?: FunnelRepo | null; raceOnDecide?: boolean } = {}) {
  const funnels = memoryFunnelRepo();
  const plan = planDeterministic(brief);
  const funnel = await funnels.create(WS, { titulo: plan.titulo, briefing: brief, resumo: plan.resumo, etapas: plan.etapas, pecas: plan.pecas });
  const task: TaskRow = {
    id: 't1',
    workspaceId: WS,
    requestId: null,
    agent: 'arquiteto-de-funil',
    kind: 'funil',
    titulo: plan.titulo,
    output: 'output' in over ? over.output : funnelTaskOutput(funnel.id, plan),
    estado: over.estado ?? 'aguardando_aprovacao',
    nota: null,
    decididaEm: null,
    createdAt: new Date('2026-12-17T10:00:00Z')
  };
  const tasks: TaskRepo = {
    async find(ws, id) {
      return ws === task.workspaceId && id === task.id ? task : null;
    },
    async decide(ws, id, data) {
      if (over.raceOnDecide || ws !== task.workspaceId || id !== task.id || task.estado !== 'aguardando_aprovacao') return null;
      Object.assign(task, { estado: data.estado, nota: data.nota, decididaEm: data.decididaEm });
      return task;
    }
  };
  const memory = testMemoryRepo();
  const deps: DecideDeps = { tasks, suggestions: noSuggestions, ...(over.funnels === null ? {} : { funnels: over.funnels ?? funnels }), memory, now: () => NOW };
  return { deps, task, funnels, funnel, memory };
}

const stateOf = async (funnels: FunnelRepo, id: string): Promise<FunnelView['estado'] | undefined> => (await funnels.find(WS, id))?.estado;

describe('aprovar um funil', () => {
  it('a tarefa vira aprovada, o funil aprovado, e NADA é enviado à agência (AD-8)', async () => {
    const { deps, task, funnels, funnel } = await setup();
    const result = await aprovar(deps, WS, 'tarefa:t1');
    expect(result).toEqual({ id: 'tarefa:t1', origem: 'tarefa', estado: 'aprovada', href: `/funil?id=${funnel.id}` });
    expect(task.estado).toBe('aprovada');
    expect(task.decididaEm).toEqual(NOW);
    expect(await stateOf(funnels, funnel.id)).toBe('aprovado');
    const after = await funnels.find(WS, funnel.id);
    expect(after?.pecas.every((p) => p.requestId === null && p.texto === null)).toBe(true);
  });

  it('não aceita edição junto da aprovação (o funil se ajusta na tela do funil)', async () => {
    const { deps, task, funnels, funnel } = await setup();
    await expect(aprovar(deps, WS, 'tarefa:t1', { titulo: 'x' })).rejects.toMatchObject({ status: 400 });
    expect(task.estado).toBe('aguardando_aprovacao');
    expect(await stateOf(funnels, funnel.id)).toBe('rascunho');
  });

  it('funil arquivado não ressuscita: 409, e a tarefa continua esperando para ser recusada', async () => {
    const { deps, task, funnels, funnel } = await setup();
    await funnels.updateMeta(WS, funnel.id, { estado: 'arquivado' });
    await expect(aprovar(deps, WS, 'tarefa:t1')).rejects.toMatchObject({ status: 409 });
    expect(task.estado).toBe('aguardando_aprovacao');
    expect(await stateOf(funnels, funnel.id)).toBe('arquivado');
  });

  it('funil que sumiu (ou output sem ponteiro, ou de outra empresa) é 404 ao aprovar', async () => {
    const gone = await setup({ output: { funnelId: 'nao_existe' } });
    await expect(aprovar(gone.deps, WS, 'tarefa:t1')).rejects.toMatchObject({ status: 404 });
    const broken = await setup({ output: 'lixo' });
    await expect(aprovar(broken.deps, WS, 'tarefa:t1')).rejects.toMatchObject({ status: 404 });
    // INV-3: o ponteiro aponta para um funil de outra empresa; a tarefa é desta
    const other = await setup();
    const foreign = await other.funnels.create('outra', { titulo: 'Alheio', briefing: brief, resumo: '', etapas: [], pecas: [] });
    other.task.output = { funnelId: foreign.id };
    await expect(aprovar(other.deps, WS, 'tarefa:t1')).rejects.toMatchObject({ status: 404 });
    expect(await stateOf(other.funnels, foreign.id)).toBeUndefined();
    expect((await other.funnels.find('outra', foreign.id))?.estado).toBe('rascunho');
  });

  it('já decidida: 409; sem o repositório do funil: 503 e nada muda', async () => {
    const decided = await setup({ estado: 'aprovada' });
    await expect(aprovar(decided.deps, WS, 'tarefa:t1')).rejects.toMatchObject({ status: 409 });
    const blind = await setup({ funnels: null });
    await expect(aprovar(blind.deps, WS, 'tarefa:t1')).rejects.toMatchObject({ status: 503 });
    expect(blind.task.estado).toBe('aguardando_aprovacao');
  });

  it('perdeu a corrida (outra decisão chegou antes): 409 e o funil volta ao que era', async () => {
    const { deps, funnels, funnel } = await setup({ raceOnDecide: true });
    await expect(aprovar(deps, WS, 'tarefa:t1')).rejects.toMatchObject({ status: 409 });
    expect(await stateOf(funnels, funnel.id)).toBe('rascunho');
  });
});

describe('recusar um funil', () => {
  it('a tarefa vira recusada com o motivo, o funil é arquivado e a memória recebe uma lição desligada', async () => {
    const { deps, task, funnels, funnel, memory } = await setup();
    const result = await recusar(deps, WS, 'tarefa:t1', '  Não   quero funil de captação agora  ');
    expect(result).toEqual({ id: 'tarefa:t1', origem: 'tarefa', estado: 'recusada', href: null });
    expect(task.estado).toBe('recusada');
    expect(task.nota).toBe('Não quero funil de captação agora');
    expect(await stateOf(funnels, funnel.id)).toBe('arquivado');
    expect(memory.rows).toHaveLength(1);
    expect(memory.rows[0]).toMatchObject({ workspaceId: WS, ativo: false, origem: 'recusa' });
  });

  it('sem motivo: recusa e arquiva, sem lição; falha da memória não derruba a recusa', async () => {
    const plain = await setup();
    await recusar(plain.deps, WS, 'tarefa:t1');
    expect(plain.task.estado).toBe('recusada');
    expect(await stateOf(plain.funnels, plain.funnel.id)).toBe('arquivado');
    expect(plain.memory.rows).toHaveLength(0);

    const broken = await setup();
    broken.deps.memory = { ...broken.memory, create: async () => Promise.reject(new Error('memória fora')) };
    await expect(recusar(broken.deps, WS, 'tarefa:t1', 'Não é o momento certo para isso')).resolves.toMatchObject({ estado: 'recusada' });
    expect(broken.task.estado).toBe('recusada');
  });

  it('recusar tira da caixa mesmo se o funil sumiu ou já estava arquivado', async () => {
    const gone = await setup({ output: { funnelId: 'nao_existe' } });
    await expect(recusar(gone.deps, WS, 'tarefa:t1', 'Não quero mais')).resolves.toMatchObject({ estado: 'recusada' });
    const archived = await setup();
    await archived.funnels.updateMeta(WS, archived.funnel.id, { estado: 'arquivado' });
    await expect(recusar(archived.deps, WS, 'tarefa:t1')).resolves.toMatchObject({ estado: 'recusada' });
  });

  it('perdeu a corrida: 409 e o funil não fica arquivado', async () => {
    const { deps, funnels, funnel } = await setup({ raceOnDecide: true });
    await expect(recusar(deps, WS, 'tarefa:t1', 'Não')).rejects.toMatchObject({ status: 409 });
    expect(await stateOf(funnels, funnel.id)).toBe('rascunho');
  });

  it('em lote, funis do mesmo tipo são decididos um a um', async () => {
    const { deps, task } = await setup();
    const results = await decideBatch(deps, WS, { acao: 'recusar', ids: ['tarefa:t1'], motivo: null });
    expect(results).toEqual([{ id: 'tarefa:t1', ok: true, estado: 'recusada', href: null }]);
    expect(task.estado).toBe('recusada');
  });
});

describe('INV-3 na decisão', () => {
  it('uma tarefa de outra empresa não existe: 404, e o funil dela não muda', async () => {
    const { deps, task, funnels, funnel } = await setup();
    await expect(aprovar(deps, 'outra', 'tarefa:t1')).rejects.toMatchObject({ status: 404 });
    await expect(recusar(deps, 'outra', 'tarefa:t1', 'x')).rejects.toMatchObject({ status: 404 });
    expect(task.estado).toBe('aguardando_aprovacao');
    expect(await stateOf(funnels, funnel.id)).toBe('rascunho');
  });
});

describe('presentTask de um funil', () => {
  const plan = planDeterministic(brief);

  it('mostra o resumo, um campo por etapa e o endereço do funil', () => {
    const view = presentTask('funil', plan.titulo, funnelTaskOutput('fun_1', plan));
    expect(view.href).toBe('/funil?id=fun_1');
    expect(view.editavel).toBeNull();
    expect(view.resumo.length).toBeLessThanOrEqual(140);
    expect(view.resumo).toContain(`${plan.pecas.length} peças em 4 etapas`);
    const labels = view.conteudo.campos.map((c) => c.rotulo);
    expect(labels.slice(0, 2)).toEqual(['Resumo', 'Peças']);
    expect(labels[2]).toMatch(/^Atração \(dias 1 a \d+\)$/);
    expect(labels).toHaveLength(6);
    expect(view.conteudo.campos[2].valor).toMatch(/^Objetivo: [^\n]+\nMensagem: [^\n]+\nO que medir: [^\n]+$/);
  });

  it('lê o output sem confiar: lixo vira um cartão simples e etapa desconhecida some', () => {
    for (const output of [null, undefined, 'texto', 7, [], {}, { funnelId: 42 }, { funnelId: '../x' }, { funnelId: 'ok_1', etapas: 'x', totalPecas: -1 }]) {
      const view = presentTask('funil', 'Funil de teste', output);
      expect(view.resumo).toBe('Funil de teste');
      expect(view.conteudo.campos).toEqual([]);
      expect(view.href).toBe(typeof output === 'object' && output && 'funnelId' in output && (output as { funnelId: unknown }).funnelId === 'ok_1' ? '/funil?id=ok_1' : '/funil');
    }
    const mixed = presentTask('funil', 'F', { funnelId: 'a', etapas: [{ etapa: 'viral', objetivo: 'x' }, { etapa: 'atracao', objetivo: 'Ser visto', diaInicio: 1, diaFim: 5 }, { etapa: 'atracao', objetivo: 'repetida' }] });
    expect(mixed.conteudo.campos).toHaveLength(1);
    expect(mixed.conteudo.campos[0]).toEqual({ rotulo: 'Atração (dias 1 a 5)', valor: 'Objetivo: Ser visto' });
  });

  it('um id com caracteres estranhos não entra no endereço', () => {
    expect(presentTask('funil', 'F', { funnelId: 'a b?x=1' }).href).toBe('/funil');
  });
});
