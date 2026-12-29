// O Gerente de publicação: proposta de horário (com e sem dados, passado, antecedência, janela), bloqueios e a tarefa.
// Repositórios em memória: sem banco, sem rede e sem Meta. Nada aqui agenda ou publica (AD-8).
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { BAND_LABELS, WEEKDAYS, type HeatmapData } from '@/lib/account-view';
import { buildActivity } from '@/lib/activity-view';
import type { Slot } from '@/lib/calendar';
import type { StoredAccount } from '@/lib/publishing/instagram-account';
import type { MediaPostView } from '@/lib/publishing/media-view';
import { PLACEHOLDER_IMAGE_PROVIDER } from '@/lib/publishing/constants';
import type { PublicationEstado } from '@/lib/publishing/types';
import {
  MAX_AHEAD_DAYS,
  lookupPlan,
  planPublication,
  proposeTime,
  requestPlan,
  type PlanRepo,
  type PlanTaskRepo,
  type PostInfo,
  type WaitingPlan
} from './publication-manager';
import { addDays, formatQuando, localInputFromQuando, quandoFromLocalInput, readPlan, saoPauloDay } from './publication-plan';

const WS = 'ws1';
// Quinta-feira, 17/12/2026, 12h em São Paulo
const NOW = new Date('2026-12-17T15:00:00Z');
const SEXTA = '2026-12-18';

/** Mapa 7x8 com os níveis dados: `cells` é `[dia 0=seg..6=dom, faixa 0..7, nível]`. */
function heat(cells: Array<[number, number, number]>): HeatmapData {
  const values = WEEKDAYS.map(() => BAND_LABELS.map(() => 0));
  for (const [d, b, level] of cells) values[d][b] = level;
  return { rows: WEEKDAYS, columns: BAND_LABELS, values, peak: { day: 'Qui', dayName: 'quinta', band: '18h', people: 1 } };
}

const account = (over: Partial<StoredAccount> = {}): StoredAccount => ({
  igUserId: '1784',
  username: 'intercert',
  tokenCifrado: 'v1:token-cifrado-secreto',
  estado: 'conectada',
  motivo: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  ...over
});

function memoryRepo(over: { post?: PostInfo | null; account?: StoredAccount | null; blocking?: PublicationEstado | null; heatmap?: HeatmapData | null } = {}) {
  const calls = { activity: 0 };
  const repo: PlanRepo = {
    async postInfo() {
      return 'post' in over ? (over.post ?? null) : { formatId: 'instagram-feed-quadrado', imageProvider: 'gemini', hasImage: true };
    },
    async blocking() {
      return over.blocking ?? null;
    },
    async account() {
      return 'account' in over ? (over.account ?? null) : account();
    },
    async activity() {
      calls.activity++;
      return over.heatmap ?? null;
    }
  };
  return { repo, calls };
}

function memoryTasks(initial: WaitingPlan[] = []) {
  const state = { waiting: initial, created: [] as Array<Record<string, unknown>> };
  const tasks: PlanTaskRepo = {
    async waiting() {
      return state.waiting;
    },
    async create(_ws, data) {
      state.created.push({ ...data });
      const row = { id: `t${state.created.length}`, createdAt: NOW };
      state.waiting = [...state.waiting, { id: row.id, output: data.output, createdAt: NOW }];
      return row;
    }
  };
  return { tasks, state };
}

const plan = (args: { date?: string; now?: Date; heatmap?: HeatmapData | null; slot?: Slot }) =>
  proposeTime({ date: args.date ?? SEXTA, slot: args.slot ?? 1, now: args.now ?? NOW, heatmap: args.heatmap ?? null });

describe('proposta de horário', () => {
  it('sem histórico suficiente usa o horário padrão das 12h e diz isso', () => {
    const p = plan({});
    expect(p).toMatchObject({ date: SEXTA, slot: 1, quando: '2026-12-18T12:00:00-03:00' });
    expect(p?.motivo).toContain('Sem histórico suficiente');
    expect(p?.motivo).toContain('12h');
    expect(p?.motivo.endsWith('.')).toBe(true);
  });

  it('com dados usa a faixa mais ativa do dia da semana do post', () => {
    // sexta (4): 9h nível 2, 18h nível 4
    const p = plan({ heatmap: heat([[4, 3, 2], [4, 6, 4], [3, 4, 4]]) });
    expect(p?.quando).toBe('2026-12-18T18:00:00-03:00');
    expect(p?.motivo).toContain('sexta');
    expect(p?.motivo).toContain('18h');
    expect(p?.motivo).not.toContain('Sem histórico');
  });

  it('sem atividade nesse dia da semana, usa a faixa mais forte da conta toda', () => {
    const p = plan({ heatmap: heat([[1, 5, 3], [2, 5, 2], [2, 7, 4]]) });
    expect(p?.quando).toBe('2026-12-18T15:00:00-03:00');
    expect(p?.motivo).toContain('sexta');
  });

  it('nunca propõe faixa da madrugada (antes das 6h)', () => {
    expect(plan({ heatmap: heat([[4, 0, 4], [4, 1, 3]]) })?.quando).toBe('2026-12-18T12:00:00-03:00');
    expect(plan({ heatmap: heat([[4, 0, 4], [4, 2, 1]]) })?.quando).toBe('2026-12-18T06:00:00-03:00');
  });

  it('tem 5 posts no mínimo: com 4 posts o mapa não existe e vale o padrão; com 5 vale o melhor horário', () => {
    const post = (id: string, publishedAt: string, likes: number): MediaPostView => ({
      id,
      tipo: 'FEED',
      origem: 'instagram',
      publishedAt,
      legenda: id,
      permalink: null,
      thumbnail: null,
      contagens: { likes, comments: 0 },
      ultima: null,
      tentativa: null,
      serie: []
    });
    const hot = ['2026-12-10', '2026-12-03', '2026-11-26', '2026-11-19'].map((d, i) => post(`h${i}`, `${d}T21:00:00Z`, 100));
    const cold = post('c', '2026-12-08T13:00:00Z', 2);
    expect(plan({ date: '2026-12-24', heatmap: buildActivity(hot, '30d', '2026-12-16').horarios })?.motivo).toContain('Sem histórico suficiente');
    // quinta 24/12: o pico das 18h entra
    expect(plan({ date: '2026-12-24', heatmap: buildActivity([...hot, cold], '30d', '2026-12-16').horarios })?.quando).toBe('2026-12-24T18:00:00-03:00');
  });

  it('o horário é sempre no fuso de São Paulo e lê de volta como o mesmo instante', () => {
    const p = plan({})!;
    expect(new Date(p.quando).toISOString()).toBe('2026-12-18T15:00:00.000Z');
    expect(formatQuando(p.quando)).toBe('18/12 às 12h');
  });

  it('o dia do post já passou: vai para hoje, no próximo horário que dá, e explica', () => {
    const p = plan({ date: '2026-12-10' });
    // 12h de hoje está a 0 minutos (menos de 15): fica o horário de reserva das 18h
    expect(p).toMatchObject({ date: '2026-12-10', quando: '2026-12-17T18:00:00-03:00' });
    expect(p?.motivo).toContain('já passou');
  });

  it('o dia do post é hoje e a melhor faixa já passou: usa a próxima do dia', () => {
    // quinta (3): 12h nível 4 (passou), 18h nível 2
    const p = plan({ date: '2026-12-17', heatmap: heat([[3, 4, 4], [3, 6, 2]]) });
    expect(p?.quando).toBe('2026-12-17T18:00:00-03:00');
    expect(p?.motivo).toContain('já passou');
  });

  it('hoje já não sobra horário: vai para o dia seguinte', () => {
    const p = plan({ date: '2026-12-17', now: new Date('2026-12-17T23:00:00Z') }); // 20h
    expect(p?.quando).toBe('2026-12-18T12:00:00-03:00');
    expect(p?.motivo).toContain('18 de dezembro');
  });

  it('exige 15 minutos de antecedência: com 15 exatos passa, com menos não', () => {
    expect(plan({ date: '2026-12-17', now: new Date('2026-12-17T14:45:00Z') })?.quando).toBe('2026-12-17T12:00:00-03:00'); // 11h45
    expect(plan({ date: '2026-12-17', now: new Date('2026-12-17T14:46:00Z') })?.quando).toBe('2026-12-17T18:00:00-03:00'); // 11h46
  });

  it('respeita a janela do agendador: além de um ano não há plano', () => {
    const limit = addDays(saoPauloDay(NOW), MAX_AHEAD_DAYS);
    expect(plan({ date: limit })).not.toBeNull();
    expect(plan({ date: addDays(limit, 1) })).toBeNull();
  });

  it('o horário proposto passa nas regras do agendador (5 min à frente, no máximo 366 dias)', () => {
    for (const date of ['2026-12-17', '2026-12-18', '2027-12-12', '2026-11-01']) {
      const p = plan({ date })!;
      const ms = new Date(p.quando).getTime() - NOW.getTime();
      expect(ms).toBeGreaterThanOrEqual(5 * 60 * 1000);
      expect(ms).toBeLessThanOrEqual(366 * 24 * 3600 * 1000);
    }
  });
});

describe('bloqueios', () => {
  const blocked = async (over: Parameters<typeof memoryRepo>[0]) => {
    const { repo } = memoryRepo(over);
    return planPublication({ repo, now: () => NOW }, WS, SEXTA, 1);
  };

  it('post sem imagem: "Falta a arte", com o caminho para gerar', async () => {
    for (const post of [null, { formatId: 'instagram-feed-quadrado', imageProvider: 'gemini', hasImage: false }]) {
      const r = await blocked({ post });
      expect(r).toMatchObject({ ok: false, bloqueio: { codigo: 'sem_arte', caminho: { href: '/?data=2026-12-18&pos=1' } } });
      expect(!r.ok && r.bloqueio.mensagem).toContain('Falta a arte');
    }
  });

  it('foto padrão antiga e formato de outra rede não se publicam', async () => {
    expect(await blocked({ post: { formatId: 'instagram-feed-quadrado', imageProvider: PLACEHOLDER_IMAGE_PROVIDER, hasImage: true } })).toMatchObject({ bloqueio: { codigo: 'foto_padrao' } });
    expect(await blocked({ post: { formatId: 'facebook-story', imageProvider: 'gemini', hasImage: true } })).toMatchObject({ bloqueio: { codigo: 'formato' } });
  });

  it('sem conta: "Conecte o Instagram"; conta vencida ou revogada: pede para conectar de novo', async () => {
    const none = await blocked({ account: null });
    expect(none).toMatchObject({ ok: false, bloqueio: { codigo: 'sem_conta', caminho: { href: '/instagram' } } });
    expect(!none.ok && none.bloqueio.mensagem).toContain('Conecte o Instagram');
    for (const estado of ['vencida', 'revogada'] as const) {
      const r = await blocked({ account: account({ estado }) });
      expect(r).toMatchObject({ ok: false, bloqueio: { codigo: 'conta_vencida' } });
      expect(!r.ok && r.bloqueio.mensagem).toContain(estado);
    }
  });

  it('conta perto de vencer ainda serve', async () => {
    expect((await blocked({ account: account({ estado: 'perto_de_vencer' }) })).ok).toBe(true);
  });

  it('post já agendado ou publicado: bloqueia com o motivo do fluxo de publicar', async () => {
    expect(await blocked({ blocking: 'agendada' })).toMatchObject({ bloqueio: { codigo: 'ja_agendado' } });
    for (const estado of ['publicada', 'publicando'] as const) expect(await blocked({ blocking: estado })).toMatchObject({ bloqueio: { codigo: 'ja_publicado' } });
  });

  it('dia longe demais: bloqueia', async () => {
    const { repo } = memoryRepo({});
    expect(await planPublication({ repo, now: () => NOW }, WS, '2028-01-01', 1)).toMatchObject({ bloqueio: { codigo: 'data_longe' } });
  });

  it('bloqueado não consulta a atividade da conta', async () => {
    const { repo, calls } = memoryRepo({ account: null });
    await planPublication({ repo, now: () => NOW }, WS, SEXTA, 1);
    expect(calls.activity).toBe(0);
  });

  it('nenhuma resposta traz o token', async () => {
    const { repo } = memoryRepo({ heatmap: heat([[4, 6, 4]]) });
    const ok = await planPublication({ repo, now: () => NOW }, WS, SEXTA, 1);
    const no = await blocked({ account: account({ estado: 'vencida' }) });
    for (const r of [ok, no]) expect(JSON.stringify(r)).not.toMatch(/token|v1:|1784/i);
  });
});

describe('a tarefa de publicação', () => {
  it('criar o plano grava UMA tarefa com o plano e não faz mais nada', async () => {
    const { repo } = memoryRepo({});
    const { tasks, state } = memoryTasks();
    const r = await requestPlan({ repo, tasks, now: () => NOW }, WS, SEXTA, 1);
    expect(r.ok).toBe(true);
    expect(state.created).toHaveLength(1);
    expect(state.created[0]).toMatchObject({ input: { date: SEXTA, slot: 1 }, output: { date: SEXTA, slot: 1, quando: '2026-12-18T12:00:00-03:00' } });
    expect(String(state.created[0].titulo)).toContain('18 de dezembro');
    expect(r.ok && r.plano).toMatchObject({ tarefaId: 't1', quandoTexto: '18/12 às 12h' });
  });

  it('um plano esperando por post: o segundo pedido dá 409, e outro post pode ter o seu', async () => {
    const { repo } = memoryRepo({});
    const { tasks, state } = memoryTasks();
    await requestPlan({ repo, tasks, now: () => NOW }, WS, SEXTA, 1);
    await expect(requestPlan({ repo, tasks, now: () => NOW }, WS, SEXTA, 1)).rejects.toMatchObject({ status: 409 });
    await expect(requestPlan({ repo, tasks, now: () => NOW }, WS, SEXTA, 1)).rejects.toBeInstanceOf(ApiError);
    expect((await requestPlan({ repo, tasks, now: () => NOW }, WS, SEXTA, 2)).ok).toBe(true);
    expect(state.created).toHaveLength(2);
  });

  it('bloqueado não grava nada', async () => {
    const { repo } = memoryRepo({ account: null });
    const { tasks, state } = memoryTasks();
    const r = await requestPlan({ repo, tasks, now: () => NOW }, WS, SEXTA, 1);
    expect(r).toMatchObject({ ok: false, bloqueio: { codigo: 'sem_conta' } });
    expect(state.created).toHaveLength(0);
  });

  it('a consulta devolve o plano que espera, ou o bloqueio, ou os dois vazios', async () => {
    const empty = memoryTasks();
    expect(await lookupPlan({ repo: memoryRepo({}).repo, tasks: empty.tasks, now: () => NOW }, WS, SEXTA, 1)).toEqual({ plano: null, bloqueio: null });
    expect(await lookupPlan({ repo: memoryRepo({ post: null }).repo, tasks: empty.tasks, now: () => NOW }, WS, SEXTA, 1)).toMatchObject({ plano: null, bloqueio: { codigo: 'sem_arte' } });
    const { repo } = memoryRepo({});
    await requestPlan({ repo, tasks: empty.tasks, now: () => NOW }, WS, SEXTA, 1);
    expect(await lookupPlan({ repo, tasks: empty.tasks, now: () => NOW }, WS, SEXTA, 1)).toMatchObject({ plano: { tarefaId: 't1', date: SEXTA }, bloqueio: null });
  });
});

describe('datas do plano', () => {
  it('lê o plano do JSON e ignora o que está fora do formato', () => {
    expect(readPlan({ date: SEXTA, slot: 2, quando: '2026-12-18T12:00:00-03:00', motivo: ' ok ' })).toEqual({ date: SEXTA, slot: 2, quando: '2026-12-18T12:00:00-03:00', motivo: 'ok' });
    for (const bad of [null, 'x', [], {}, { date: SEXTA, slot: 3, quando: '2026-12-18T12:00:00-03:00' }, { date: 'nope', slot: 1, quando: '2026-12-18T12:00:00-03:00' }, { date: SEXTA, slot: 1, quando: 'amanhã' }]) {
      expect(readPlan(bad)).toBeNull();
    }
  });

  it('o campo de data e hora vira o ISO de São Paulo e volta', () => {
    expect(quandoFromLocalInput('2026-12-18T09:30')).toBe('2026-12-18T09:30:00-03:00');
    expect(localInputFromQuando('2026-12-18T09:30:00-03:00')).toBe('2026-12-18T09:30');
    expect(localInputFromQuando('2026-12-18T12:30:00Z')).toBe('2026-12-18T09:30');
    expect(formatQuando('2026-12-18T09:30:00-03:00')).toBe('18/12 às 9h30');
    for (const bad of ['', '2026-12-18', '2026-13-40T10:00', '2026-12-18T25:00']) expect(quandoFromLocalInput(bad)).toBeNull();
  });
});
