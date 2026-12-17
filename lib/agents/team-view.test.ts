import { describe, expect, it, vi } from 'vitest';
import { ROSTER } from '@/lib/agents/roster';
import { buildAgentDetail, buildTeamView, MAX_RECENT_ERRORS, MAX_RECENT_TASKS, refusalRate, shortMessage, type TeamTaskDetailRow, type TeamTaskRow } from '@/lib/agents/team-view';
import type { UsageRow } from '@/lib/ai/usage-view';

// Elenco de teste: o Analista é só um "agente que ainda não trabalha" aqui. Os agentes reais já trabalham, e os testes não
// podem depender de um deles estar "em breve".
vi.mock('@/lib/agents/roster', async (importOriginal) => {
  const { rosterWithComingSoon } = await import('@/lib/agents/roster-test-helpers');
  return rosterWithComingSoon(await importOriginal<typeof import('@/lib/agents/roster')>(), 'analista');
});

const NOW = new Date('2026-12-17T15:00:00Z');

function usage(task: string, over: Partial<UsageRow> = {}): UsageRow {
  return { task, provider: 'openai', model: 'gpt-4o-mini', inputTokens: 100, outputTokens: 50, costMicroUsd: 1000, ms: 500, ok: true, createdAt: '2026-12-16T12:00:00Z', ...over };
}

const task = (agent: string, estado: string, createdAt = '2026-12-16T12:00:00Z'): TeamTaskRow => ({ agent, estado, createdAt });
const many = (agent: string, estado: string, n: number): TeamTaskRow[] => Array.from({ length: n }, () => task(agent, estado));

const base = { period: '30d' as const, now: NOW, usage: [], tasks: [], suggestions: [], settings: [] };
const card = (view: ReturnType<typeof buildTeamView>, id: string) => view.agents.find((a) => a.id === id)!;

describe('buildTeamView', () => {
  it('traz um cartão por agente do elenco, na ordem do ROSTER, com a situação', () => {
    const view = buildTeamView(base);
    expect(view.agents.map((a) => a.id)).toEqual(ROSTER.map((a) => a.id));
    expect(card(view, 'redator').situacao).toBe('ativo');
    expect(card(view, 'analista').situacao).toBe('em-breve');
  });

  it('sem nenhum dado: custo "Sem dado" (null), nada de zero inventado, sem atividade', () => {
    const view = buildTeamView(base);
    for (const a of view.agents) {
      expect(a.costMicroUsd).toBeNull();
      expect(a.calls).toBe(0);
      expect(a.refusalRate).toBeNull();
      expect(a.lastActivityAt).toBeNull();
    }
    expect(view.totals.costMicroUsd).toBeNull();
    expect(view.totals.lastActivityAt).toBeNull();
    expect(view.mostExpensive).toBeNull();
    expect(view.mostRefused).toBeNull();
  });

  it('atribui chamadas, falhas e custo ao agente dono da tarefa de IA', () => {
    const view = buildTeamView({
      ...base,
      usage: [
        usage('texto-post', { costMicroUsd: 400 }),
        usage('texto-post', { costMicroUsd: 600 }),
        usage('imagem-post', { costMicroUsd: 5000 }),
        usage('analise-marca', { costMicroUsd: 2000, ok: true }),
        usage('imagem-post', { costMicroUsd: null, ok: false }),
        usage('pauta-mensal', { costMicroUsd: 300 }),
        usage('revisao-marca', { costMicroUsd: 50 })
      ]
    });
    expect(card(view, 'redator')).toMatchObject({ calls: 2, failures: 0, costMicroUsd: 1000 });
    // o Diretor de arte soma imagem e análise da marca
    expect(card(view, 'diretor-de-arte')).toMatchObject({ calls: 3, failures: 1, costMicroUsd: 7000 });
    expect(card(view, 'estrategista')).toMatchObject({ calls: 1, costMicroUsd: 300 });
    expect(card(view, 'revisor-de-marca')).toMatchObject({ calls: 1, costMicroUsd: 50 });
    expect(view.totals).toMatchObject({ calls: 7, failures: 1, costMicroUsd: 8350 });
  });

  it('ignora tarefa de IA sem dono e agente desconhecido', () => {
    const view = buildTeamView({ ...base, usage: [usage('tarefa-que-nao-existe')], tasks: [task('fantasma', 'aprovada')] });
    expect(view.totals.calls).toBe(0);
    expect(view.totals.tasksTotal).toBe(0);
  });

  it('só falhas sem custo estimado continua "Sem dado", não zero', () => {
    const view = buildTeamView({ ...base, usage: [usage('texto-post', { ok: false, costMicroUsd: null })] });
    expect(card(view, 'redator')).toMatchObject({ calls: 1, failures: 1, costMicroUsd: null });
  });

  it('custo zero real (estimado em 0) não vira "Sem dado"', () => {
    const view = buildTeamView({ ...base, usage: [usage('texto-post', { costMicroUsd: 0 })] });
    expect(card(view, 'redator').costMicroUsd).toBe(0);
    expect(view.mostExpensive).toBeNull();
  });

  it('conta tarefas por estado e as decididas', () => {
    const view = buildTeamView({
      ...base,
      tasks: [...many('redator', 'aprovada', 3), ...many('redator', 'recusada', 2), task('redator', 'falhou'), task('redator', 'aguardando_aprovacao'), task('redator', 'pendente'), task('redator', 'em_andamento')]
    });
    const redator = card(view, 'redator');
    expect(redator.tasks).toEqual({ pendente: 1, em_andamento: 1, aguardando_aprovacao: 1, aprovada: 3, recusada: 2, falhou: 1 });
    expect(redator).toMatchObject({ tasksTotal: 9, approved: 3, refused: 2, decided: 5 });
  });

  it('ignora estado de tarefa que o contrato não conhece', () => {
    const view = buildTeamView({ ...base, tasks: [task('redator', 'inventado')] });
    expect(card(view, 'redator').tasksTotal).toBe(0);
  });

  it('taxa de recusa só com pelo menos 5 decididas; senão "Poucos dados" (null)', () => {
    const four = buildTeamView({ ...base, tasks: [...many('redator', 'aprovada', 2), ...many('redator', 'recusada', 2)] });
    expect(card(four, 'redator').refusalRate).toBeNull();
    const five = buildTeamView({ ...base, tasks: [...many('redator', 'aprovada', 3), ...many('redator', 'recusada', 2)] });
    expect(card(five, 'redator').refusalRate).toBe(40);
    const none = buildTeamView({ ...base, tasks: many('redator', 'aprovada', 5) });
    expect(card(none, 'redator').refusalRate).toBe(0);
  });

  it('refusalRate arredonda a uma casa e respeita o mínimo', () => {
    expect(refusalRate(1, 4)).toBeNull();
    expect(refusalRate(1, 6)).toBe(16.7);
    expect(refusalRate(0, 0)).toBeNull();
  });

  it('as sugestões do Estrategista contam como decisões do dono e aparecem separadas', () => {
    const s = (status: string) => ({ agent: 'estrategista', status, createdAt: '2026-12-10T12:00:00Z' });
    const view = buildTeamView({ ...base, suggestions: [s('sugerida'), s('aprovada'), s('aprovada'), s('aprovada'), s('recusada'), s('recusada')] });
    const e = card(view, 'estrategista');
    expect(e.suggestions).toEqual({ sugeridas: 6, aprovadas: 3, recusadas: 2, aguardando: 1 });
    expect(e).toMatchObject({ approved: 3, refused: 2, decided: 5, refusalRate: 40 });
    expect(card(view, 'redator').suggestions).toBeNull();
  });

  it('totais da equipe, o mais caro e o mais recusado', () => {
    const view = buildTeamView({
      ...base,
      usage: [usage('texto-post', { costMicroUsd: 1000 }), usage('imagem-post', { costMicroUsd: 9000 })],
      tasks: [...many('redator', 'aprovada', 2), ...many('redator', 'recusada', 4), ...many('diretor-de-arte', 'aprovada', 5), ...many('diretor-de-arte', 'recusada', 1)]
    });
    expect(view.totals).toMatchObject({ costMicroUsd: 10000, approved: 7, refused: 5, decided: 12, refusalRate: 41.7, tasksTotal: 12 });
    expect(view.mostExpensive).toEqual({ agent: 'diretor-de-arte', costMicroUsd: 9000 });
    expect(view.mostRefused).toEqual({ agent: 'redator', refusalRate: 66.7 });
  });

  it('mostRefused ignora quem recusou pouco (poucos dados) e quem nunca foi recusado', () => {
    const view = buildTeamView({ ...base, tasks: [...many('redator', 'recusada', 4), ...many('revisor-de-marca', 'aprovada', 6)] });
    expect(view.mostRefused).toBeNull();
  });

  it('o período recorta: 7d deixa de fora o que tem 20 dias', () => {
    const old = '2026-11-27T12:00:00Z';
    const input = { ...base, usage: [usage('texto-post', { createdAt: old }), usage('texto-post')], tasks: [task('redator', 'aprovada', old), task('redator', 'aprovada')] };
    expect(card(buildTeamView({ ...input, period: '7d' }), 'redator')).toMatchObject({ calls: 1, tasksTotal: 1 });
    expect(card(buildTeamView({ ...input, period: '30d' }), 'redator')).toMatchObject({ calls: 2, tasksTotal: 2 });
    expect(card(buildTeamView({ ...input, period: '90d' }), 'redator').calls).toBe(2);
    expect(buildTeamView({ ...input, period: '7d' }).period).toBe('7d');
  });

  it('ignora linhas no futuro (depois de agora)', () => {
    const view = buildTeamView({ ...base, usage: [usage('texto-post', { createdAt: '2026-12-18T12:00:00Z' })] });
    expect(card(view, 'redator').calls).toBe(0);
  });

  it('a última atividade é o sinal mais recente entre IA, tarefa e sugestão', () => {
    const view = buildTeamView({
      ...base,
      usage: [usage('pauta-mensal', { createdAt: '2026-12-10T10:00:00Z' })],
      tasks: [task('estrategista', 'aprovada', '2026-12-12T10:00:00Z')],
      suggestions: [{ agent: 'estrategista', status: 'sugerida', createdAt: '2026-12-15T09:30:00Z' }]
    });
    expect(card(view, 'estrategista').lastActivityAt).toBe('2026-12-15T09:30:00.000Z');
    expect(view.totals.lastActivityAt).toBe('2026-12-15T09:30:00.000Z');
  });

  it('o nível de autonomia vem da configuração; sem linha vale "sempre_pedir" e roda sozinho', () => {
    const view = buildTeamView({ ...base, settings: [{ agent: 'revisor-de-marca', autonomia: 'pedir_so_o_importante', ativo: false }, { agent: 'redator', autonomia: 'valor-estranho', ativo: true }] });
    expect(card(view, 'revisor-de-marca')).toMatchObject({ autonomia: 'pedir_so_o_importante', rodaSozinho: false });
    expect(card(view, 'redator')).toMatchObject({ autonomia: 'sempre_pedir', rodaSozinho: true });
    expect(card(view, 'estrategista')).toMatchObject({ autonomia: 'sempre_pedir', rodaSozinho: true });
  });
});

describe('shortMessage', () => {
  it('tira chaves, tokens e códigos longos', () => {
    const text = 'Falhou com sk-abcdefghijklmnop1234 e Bearer abc.def.ghi e api_key=segredo123 e ' + 'x'.repeat(40);
    const out = shortMessage(text);
    expect(out).not.toContain('abcdefghijklmnop1234');
    expect(out).not.toContain('abc.def.ghi');
    expect(out).not.toContain('segredo123');
    expect(out).not.toContain('xxxxxxxx');
  });

  it('corta no limite e junta espaços; vazio fica vazio', () => {
    expect(shortMessage('a   b\n c')).toBe('a b c');
    const out = shortMessage('palavra '.repeat(60), 40);
    expect(out.length).toBeLessThanOrEqual(40);
    expect(out.endsWith('…')).toBe(true);
    expect(shortMessage(null)).toBe('');
  });
});

describe('buildAgentDetail', () => {
  const detailRow = (n: number, over: Partial<TeamTaskDetailRow> = {}): TeamTaskDetailRow => ({
    id: `t${n}`,
    requestId: null,
    agent: 'redator',
    kind: 'post',
    titulo: `Post ${n}`,
    estado: 'aprovada',
    nota: null,
    createdAt: new Date(Date.UTC(2026, 11, 1, 12, n)).toISOString(),
    decididaEm: null,
    ...over
  });
  const input = { agent: 'redator' as const, period: '30d' as const, now: NOW, usage: [] as UsageRow[], suggestions: [], settings: [], taskDetails: [] as TeamTaskDetailRow[] };

  it('custo por dia: um item por dia do período, dias vazios valem 0, só do agente', () => {
    const detail = buildAgentDetail({ ...input, period: '7d', usage: [usage('texto-post', { costMicroUsd: 2_000_000, createdAt: '2026-12-16T12:00:00Z' }), usage('imagem-post', { costMicroUsd: 9_000_000, createdAt: '2026-12-16T12:00:00Z' })] });
    expect(detail.costByDay).toHaveLength(7);
    const day = detail.costByDay.find((d) => d.day === '2026-12-16')!;
    expect(day).toMatchObject({ calls: 1, costUsd: 2 });
    expect(detail.costByDay.filter((d) => d.calls === 0).every((d) => d.costUsd === 0)).toBe(true);
    expect(detail.agent.id).toBe('redator');
  });

  it('as últimas tarefas vêm da mais nova para a mais velha, limitadas, sem o output', () => {
    const rows = Array.from({ length: MAX_RECENT_TASKS + 5 }, (_, i) => detailRow(i));
    const detail = buildAgentDetail({ ...input, taskDetails: [...rows, detailRow(99, { agent: 'analista' })] });
    expect(detail.recentTasks).toHaveLength(MAX_RECENT_TASKS);
    expect(detail.recentTasks[0].id).toBe(`t${MAX_RECENT_TASKS + 4}`);
    expect(detail.recentTasks.every((t) => t.agent === 'redator' && t.output === null)).toBe(true);
    expect(detail.agent.tasksTotal).toBe(MAX_RECENT_TASKS + 5);
  });

  it('os erros recentes juntam falhas de IA e tarefas que falharam, só com mensagem curta e sem segredo', () => {
    const detail = buildAgentDetail({
      ...input,
      usage: [usage('texto-post', { ok: false, costMicroUsd: null, createdAt: '2026-12-16T10:00:00Z' }), usage('texto-post')],
      taskDetails: [detailRow(1, { estado: 'falhou', nota: 'Erro 401 com chave sk-segredoabcdefgh12345 no cabeçalho', createdAt: '2026-12-16T11:00:00Z' })]
    });
    expect(detail.recentErrors.map((e) => e.origem)).toEqual(['tarefa', 'ia']);
    const text = JSON.stringify(detail);
    expect(text).not.toContain('segredoabcdefgh12345');
    expect(detail.recentErrors[1].mensagem).toBe('Texto do post: a chamada à OpenAI falhou.');
    expect(detail.recentErrors.length).toBeLessThanOrEqual(MAX_RECENT_ERRORS);
  });

  it('agente "em breve" devolve detalhe vazio, não erro', () => {
    const detail = buildAgentDetail({ ...input, agent: 'analista' });
    expect(detail.agent.situacao).toBe('em-breve');
    expect(detail.recentTasks).toEqual([]);
    expect(detail.recentErrors).toEqual([]);
    expect(detail.costByDay).toHaveLength(30);
  });
});
