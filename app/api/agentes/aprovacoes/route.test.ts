// Rotas da caixa de Aprovações e da autonomia com o banco simulado: lista, filtros, decidir (tarefa e sugestão), lote com
// confirmação, autonomia, tudo por empresa, e nenhuma resposta traz chave de API nem publica/agenda algo. Sem rede nem banco.
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown> & { id: string };

const h = vi.hoisted(() => {
  process.env.OPENAI_API_KEY = 'sk-SEGREDO-openai-123';
  process.env.GEMINI_API_KEY = 'SEGREDO-gemini-456';
  process.env.ANTHROPIC_API_KEY = 'sk-ant-SEGREDO-claude-789';
  process.env.TOKEN_ENCRYPTION_KEY = 'SEGREDO-cofre-000';
  const state = {
    tasks: [] as Row[],
    suggestions: [] as Row[],
    entries: [] as Row[],
    settings: [] as Row[],
    writes: { post: 0, publication: 0 }
  };
  return { state };
});

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
// Elenco de teste: o Analista é só um "agente que ainda não trabalha" aqui. Os agentes reais já trabalham, e os testes não
// podem depender de um deles estar "em breve".
vi.mock('@/lib/agents/roster', async (importOriginal) => {
  const { rosterWithComingSoon } = await import('@/lib/agents/roster-test-helpers');
  return rosterWithComingSoon(await importOriginal<typeof import('@/lib/agents/roster')>(), 'analista');
});
vi.mock('@/lib/prisma', () => {
  const s = h.state;
  let n = 0;
  const match = (row: Row, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => row[k] === v);
  const pick = (row: Row, select?: Record<string, boolean>) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, row[k]])) : row);
  const prisma = {
    workspace: { upsert: async () => ({ id: 'ws1' }) },
    post: { create: async () => (s.writes.post++, {}) },
    publication: { create: async () => (s.writes.publication++, {}) },
    calendarEntry: {
      findMany: async ({ where }: { where: Record<string, unknown> }) => s.entries.filter((e) => match(e, where)),
      findFirst: async ({ where }: { where: Record<string, unknown> }) => s.entries.find((e) => match(e, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        const row = { ...data, id: `entry${++n}` } as Row;
        s.entries.push(row);
        return row;
      }
    },
    agentTask: {
      findMany: async ({ where, select }: { where: Record<string, unknown>; select?: Record<string, boolean> }) => s.tasks.filter((r) => match(r, where)).map((r) => pick(r, select)),
      findFirst: async ({ where, select }: { where: Record<string, unknown>; select?: Record<string, boolean> }) => {
        const r = s.tasks.find((x) => match(x, where));
        return r ? pick(r, select) : null;
      },
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const found = s.tasks.filter((r) => match(r, where));
        found.forEach((r) => Object.assign(r, data));
        return { count: found.length };
      }
    },
    agentSuggestion: {
      findMany: async ({ where }: { where: Record<string, unknown> }) => s.suggestions.filter((r) => match(r, where)),
      findFirst: async ({ where }: { where: Record<string, unknown> }) => s.suggestions.find((r) => match(r, where)) ?? null,
      findFirstOrThrow: async ({ where }: { where: Record<string, unknown> }) => s.suggestions.find((r) => match(r, where))!,
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => Object.assign(s.suggestions.find((r) => r.id === where.id)!, data),
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const found = s.suggestions.filter((r) => match(r, where));
        found.forEach((r) => Object.assign(r, data));
        return { count: found.length };
      }
    },
    agentSetting: {
      findMany: async ({ where }: { where: Record<string, unknown> }) => s.settings.filter((r) => match(r, where)),
      upsert: async ({ where, update, create }: { where: { workspaceId_agent: { workspaceId: string; agent: string } }; update: Record<string, unknown>; create: Row }) => {
        const key = where.workspaceId_agent;
        const found = s.settings.find((r) => r.workspaceId === key.workspaceId && r.agent === key.agent);
        if (found) return Object.assign(found, update);
        const row = { ...create, autonomia: 'sempre_pedir', ativo: true, ...create, id: `set${++n}` } as Row;
        s.settings.push(row);
        return row;
      }
    },
    $transaction: async (arg: unknown) => (typeof arg === 'function' ? (arg as (tx: unknown) => unknown)(prisma) : Promise.all(arg as Promise<unknown>[]))
  };
  return { getPrisma: () => prisma };
});

import { GET } from '@/app/api/agentes/aprovacoes/route';
import { POST } from '@/app/api/agentes/aprovacoes/[id]/route';
import { POST as LOTE } from '@/app/api/agentes/aprovacoes/lote/route';
import { GET as GET_AUTONOMIA, PUT as PUT_AUTONOMIA } from '@/app/api/agentes/autonomia/route';

const taskRow = (over: Row): Row => ({
  workspaceId: 'ws1',
  requestId: null,
  agent: 'redator',
  kind: 'post',
  titulo: 'Post de janeiro',
  output: { texto: { titulo: 'Título', legenda: 'Legenda do post' }, parecer: { veredito: 'ok', pontos: [], parecer: 'Tudo certo.' } },
  estado: 'aguardando_aprovacao',
  nota: null,
  decididaEm: null,
  createdAt: new Date('2026-12-17T10:00:00Z'),
  ...over
});

const sugRow = (over: Row): Row => ({
  workspaceId: 'ws1',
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

const get = (qs = '') => GET(new Request(`http://x/api/agentes/aprovacoes${qs}`));
const decide = (id: string, body: unknown) => POST(new Request(`http://x/api/agentes/aprovacoes/${id}`, { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
const lote = (body: unknown) => LOTE(new Request('http://x/api/agentes/aprovacoes/lote', { method: 'POST', body: JSON.stringify(body) }));
const putAutonomia = (body: unknown) => PUT_AUTONOMIA(new Request('http://x/api/agentes/autonomia', { method: 'PUT', body: JSON.stringify(body) }));
// A resposta é lida como texto: as rotas de keep-alive mandam espaços antes do JSON, e quem as lê precisa aparar
const read = async (res: Response) => ({ status: res.status, text: await res.text() });
const json = async (res: Response) => {
  const { status, text } = await read(res);
  return { status, body: JSON.parse(text) as Record<string, unknown> };
};

const SECRETS = ['SEGREDO-openai', 'SEGREDO-gemini', 'SEGREDO-claude', 'SEGREDO-cofre', 'sk-', 'tokenCifrado'];
const expectNoSecrets = (text: string) => {
  for (const s of SECRETS) expect(text).not.toContain(s);
};

beforeEach(() => {
  const s = h.state;
  s.tasks = [
    taskRow({ id: 't1', createdAt: new Date('2026-12-17T10:00:00Z') }),
    taskRow({ id: 't2', agent: 'diretor-de-arte', createdAt: new Date('2026-12-17T12:00:00Z') }),
    taskRow({ id: 't3', agent: 'revisor-de-marca', kind: 'revisao', output: { veredito: 'ajustar', pontos: [], parecer: 'x' }, createdAt: new Date('2026-12-17T09:00:00Z') }),
    taskRow({ id: 'tx', estado: 'aprovada' }),
    taskRow({ id: 'outra', workspaceId: 'ws-outra' })
  ];
  s.suggestions = [sugRow({ id: 's1' }), sugRow({ id: 's2', status: 'recusada' }), sugRow({ id: 's3', workspaceId: 'ws-outra' })];
  s.entries = [];
  s.settings = [];
  s.writes = { post: 0, publication: 0 };
});

describe('GET /api/agentes/aprovacoes', () => {
  it('junta tarefas e sugestões da empresa, mais novas primeiro, e conta a caixa', async () => {
    const { status, body } = await json(await get());
    expect(status).toBe(200);
    expect((body.itens as Array<{ id: string }>).map((i) => i.id)).toEqual(['tarefa:t2', 'sugestao:s1', 'tarefa:t1', 'tarefa:t3']);
    expect(body.total).toBe(4);
    expect(body.porOrigem).toEqual({ tarefa: 3, sugestao: 1 });
  });

  it('filtra por agente e por tipo, sem mudar a contagem da caixa', async () => {
    const a = (await json(await get('?agente=estrategista'))).body;
    expect((a.itens as unknown[]).length).toBe(1);
    expect(a.total).toBe(4);
    const t = (await json(await get('?tipo=revisao'))).body;
    expect((t.itens as Array<{ id: string }>).map((i) => i.id)).toEqual(['tarefa:t3']);
    const both = (await json(await get('?agente=redator&tipo=pauta'))).body;
    expect(both.itens).toEqual([]);
  });

  it('filtro desconhecido: 400', async () => {
    expect((await json(await get('?agente=fantasma'))).status).toBe(400);
    expect((await json(await get('?tipo=outro'))).status).toBe(400);
  });

  it('caixa vazia responde zero, não erro', async () => {
    h.state.tasks = [];
    h.state.suggestions = [];
    expect((await json(await get())).body).toMatchObject({ itens: [], total: 0, porOrigem: { tarefa: 0, sugestao: 0 } });
  });

  it('não traz chave nem campo interno do banco', async () => {
    const { text } = await read(await get());
    expectNoSecrets(text);
    expect(text).not.toContain('workspaceId');
  });
});

describe('POST /api/agentes/aprovacoes/[id]', () => {
  it('aprovar uma tarefa muda o estado, não cria post nem publicação e oferece o Criar post', async () => {
    const { status, body } = await json(await decide('tarefa:t1', { acao: 'aprovar' }));
    expect(status).toBe(200);
    expect(body.resultado).toEqual({ id: 'tarefa:t1', origem: 'tarefa', estado: 'aprovada', href: '/' });
    expect(h.state.tasks[0]).toMatchObject({ estado: 'aprovada', nota: null });
    expect(h.state.tasks[0].decididaEm).toBeInstanceOf(Date);
    expect(h.state.writes).toEqual({ post: 0, publication: 0 });
  });

  it('recusar guarda o motivo', async () => {
    await decide('tarefa:t1', { acao: 'recusar', motivo: 'Tom errado' });
    expect(h.state.tasks[0]).toMatchObject({ estado: 'recusada', nota: 'Tom errado' });
  });

  it('segunda decisão sobre a mesma tarefa: 409', async () => {
    await decide('tarefa:t1', { acao: 'aprovar' });
    const again = await json(await decide('tarefa:t1', { acao: 'recusar' }));
    expect(again.status).toBe(409);
    expect(again.body.error).toContain('já foi aprovada');
    expect(h.state.tasks[0].estado).toBe('aprovada');
  });

  it('não decide tarefa de outra empresa', async () => {
    expect((await json(await decide('tarefa:outra', { acao: 'aprovar' }))).status).toBe(404);
    expect(h.state.tasks[4].estado).toBe('aguardando_aprovacao');
  });

  it('aprovar uma sugestão cria só o rascunho no calendário, pela regra do Estrategista', async () => {
    const { status, body } = await json(await decide('sugestao:s1', { acao: 'aprovar' }));
    expect(status).toBe(200);
    expect(body.resultado).toEqual({ id: 'sugestao:s1', origem: 'sugestao', estado: 'aprovada', href: '/?data=2027-01-12&pos=1' });
    expect(h.state.entries).toHaveLength(1);
    expect(h.state.entries[0]).toMatchObject({ status: 'pendente' });
    expect(h.state.writes).toEqual({ post: 0, publication: 0 });
  });

  it('sugestão num dia cheio: 409 e continua esperando', async () => {
    h.state.entries = [
      { id: 'e1', workspaceId: 'ws1', date: '2027-01-12', slot: 1 },
      { id: 'e2', workspaceId: 'ws1', date: '2027-01-12', slot: 2 }
    ];
    const { status, body } = await json(await decide('sugestao:s1', { acao: 'aprovar' }));
    expect(status).toBe(409);
    expect(body.error).toContain('já tem 2 posts');
    expect(h.state.suggestions[0].status).toBe('sugerida');
  });

  it('recusar sugestão', async () => {
    expect((await json(await decide('sugestao:s1', { acao: 'recusar' }))).body.resultado).toMatchObject({ estado: 'recusada' });
    expect(h.state.entries).toHaveLength(0);
  });

  it('ação ou id inválidos: 400', async () => {
    expect((await json(await decide('tarefa:t1', { acao: 'publicar' }))).status).toBe(400);
    expect((await json(await decide('t1', { acao: 'aprovar' }))).status).toBe(400);
    expect(h.state.tasks[0].estado).toBe('aguardando_aprovacao');
  });

  it('corpo que não é JSON: 400', async () => {
    const res = await POST(new Request('http://x/y', { method: 'POST', body: 'oi' }), { params: Promise.resolve({ id: 'tarefa:t1' }) });
    expect(res.status).toBe(400);
  });

  it('as respostas não trazem chave', async () => {
    const { text } = await read(await decide('tarefa:t1', { acao: 'aprovar' }));
    expectNoSecrets(text);
  });
});

describe('POST /api/agentes/aprovacoes/lote', () => {
  it('aprova só os escolhidos, depois de confirmar, e relata cada um', async () => {
    const { status, body } = await json(await lote({ acao: 'aprovar', ids: ['tarefa:t1', 'tarefa:t2'], confirmar: true }));
    expect(status).toBe(200);
    expect(body).toMatchObject({ decididos: 2, falhas: 0 });
    expect(h.state.tasks.map((t) => t.estado)).toEqual(['aprovada', 'aprovada', 'aguardando_aprovacao', 'aprovada', 'aguardando_aprovacao']);
    expect(h.state.writes).toEqual({ post: 0, publication: 0 });
  });

  it('sem confirmar: 400 e nada muda ("aprovar tudo" não existe)', async () => {
    expect((await json(await lote({ acao: 'aprovar', ids: ['tarefa:t1'] }))).status).toBe(400);
    expect((await json(await lote({ acao: 'aprovar', ids: [], confirmar: true }))).status).toBe(400);
    expect((await json(await lote({ acao: 'aprovar', todos: true, confirmar: true }))).status).toBe(400);
    expect(h.state.tasks.filter((t) => t.estado === 'aprovada')).toHaveLength(1);
  });

  it('tipos misturados: 400 e nada muda', async () => {
    const { status } = await json(await lote({ acao: 'aprovar', ids: ['tarefa:t1', 'tarefa:t3'], confirmar: true }));
    expect(status).toBe(400);
    expect(h.state.tasks[0].estado).toBe('aguardando_aprovacao');
    expect(h.state.tasks[2].estado).toBe('aguardando_aprovacao');
  });

  it('um já decidido vira falha daquele item; os outros seguem', async () => {
    const { body } = await json(await lote({ acao: 'aprovar', ids: ['tarefa:tx', 'tarefa:t1'], confirmar: true }));
    expect(body).toMatchObject({ decididos: 1, falhas: 1 });
    expect((body.resultados as Array<{ status?: number }>)[0].status).toBe(409);
  });
});

describe('/api/agentes/autonomia', () => {
  it('sem linha: todo o elenco no padrão, com a regra fixa como texto', async () => {
    const { status, body } = await json(await GET_AUTONOMIA());
    expect(status).toBe(200);
    const agentes = body.agentes as Array<{ agente: string; autonomia: string; configuravel: boolean; padrao: boolean }>;
    expect(agentes).toHaveLength(7);
    expect(agentes.every((a) => a.autonomia === 'sempre_pedir' && a.padrao)).toBe(true);
    expect(agentes.find((a) => a.agente === 'analista')?.configuravel).toBe(false);
    expect((body.regraFixa as { texto: string }).texto).toContain('sempre esperam a sua decisão');
  });

  it('grava o nível de um agente e o devolve; o outro campo não muda', async () => {
    await putAutonomia({ agente: 'redator', autonomia: 'pedir_so_o_importante' });
    const { body } = await json(await putAutonomia({ agente: 'redator', ativo: false }));
    const redator = (body.agentes as Array<Record<string, unknown>>).find((a) => a.agente === 'redator');
    expect(redator).toMatchObject({ autonomia: 'pedir_so_o_importante', ativo: false, padrao: false });
    expect(h.state.settings).toHaveLength(1);
    expect(h.state.settings[0].workspaceId).toBe('ws1');
  });

  it('valor inválido: 400; agente "em breve": 409; nada é gravado', async () => {
    expect((await json(await putAutonomia({ agente: 'redator', autonomia: 'tudo' }))).status).toBe(400);
    expect((await json(await putAutonomia({ agente: 'analista', autonomia: 'sempre_pedir' }))).status).toBe(409);
    expect((await json(await putAutonomia({ agente: 'fantasma', ativo: true }))).status).toBe(400);
    expect(h.state.settings).toHaveLength(0);
  });

  it('só lê as linhas da empresa e nunca traz chave', async () => {
    h.state.settings = [{ id: 'x', workspaceId: 'ws-outra', agent: 'redator', autonomia: 'pedir_so_o_importante', ativo: false }];
    const { text, status } = await read(await GET_AUTONOMIA());
    expect(status).toBe(200);
    expect((JSON.parse(text).agentes as Array<{ agente: string; padrao: boolean }>).find((a) => a.agente === 'redator')?.padrao).toBe(true);
    expectNoSecrets(text);
  });
});
