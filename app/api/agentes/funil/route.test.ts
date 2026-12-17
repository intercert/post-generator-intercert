// Testes das rotas /api/agentes/funil com o banco e a IA simulados: sem rede, sem banco e sem chave de verdade.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import type { FunnelTaskRepo } from '@/lib/agents/funnel';
import type { TaskRepo } from '@/lib/agents/decide';
import type { TaskRow } from '@/lib/agents/inbox';

const SECRET = 'AIza-chave-secreta-de-teste-' + 'z'.repeat(20);

const h = vi.hoisted(() => {
  // Uma IA "configurada" para a rota escolher o provedor; a chave nunca pode aparecer na resposta
  process.env.GEMINI_API_KEY = 'AIza-chave-secreta-de-teste-' + 'z'.repeat(20);
  return {
    state: {
      ws: 'ws-a',
      repo: null as unknown as FunnelRepo,
      tasks: [] as Array<Record<string, unknown>>,
      taskRows: [] as TaskRow[],
      memoria: '',
      brandName: 'InterCert',
      asked: [] as Array<Record<string, unknown>>,
      answer: '',
      fail: null as null | Error,
      taskFails: false
    }
  };
});

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => ({}) }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.state.ws }));
vi.mock('@/lib/ai/complete', () => ({
  completeText: async (args: Record<string, unknown>) => {
    h.state.asked.push(args);
    if (h.state.fail) throw h.state.fail;
    return { text: h.state.answer, provider: args.provider, model: 'modelo-teste' };
  }
}));
vi.mock('@/lib/agents/funnel-server', () => ({
  lazyFunnelRepo: () => h.state.repo,
  loadFunnelContext: async () => ({ brand: { ...(await import('@/lib/brand')).DEFAULT_BRAND, nome: h.state.brandName }, memoria: h.state.memoria }),
  prismaFunnelTaskRepo: (): FunnelTaskRepo => ({
    async create(workspaceId, data) {
      if (h.state.taskFails) throw new Error(`banco fora com a chave ${SECRET}`);
      h.state.tasks.push({ workspaceId, agent: 'arquiteto-de-funil', kind: 'funil', estado: 'aguardando_aprovacao', ...data });
      return { id: `tarefa_${h.state.tasks.length}` };
    }
  })
}));
vi.mock('@/lib/agents/inbox-repo', () => ({
  prismaTaskRepo: (): TaskRepo => ({
    async find(ws, id) {
      return h.state.taskRows.find((t) => t.id === id && t.workspaceId === ws) ?? null;
    },
    async decide(ws, id, data) {
      const row = h.state.taskRows.find((t) => t.id === id && t.workspaceId === ws && t.estado === 'aguardando_aprovacao');
      if (!row) return null;
      Object.assign(row, { estado: data.estado, nota: data.nota });
      return row;
    }
  })
}));

import { GET as getOne, PATCH } from '@/app/api/agentes/funil/[id]/route';
import { POST as archive } from '@/app/api/agentes/funil/[id]/arquivar/route';
import { GET as list, POST as create } from '@/app/api/agentes/funil/route';
import { planDeterministic } from '@/lib/agents/funnel';
import { memoryFunnelRepo } from '@/lib/agents/funnel-repo';
import type { FunnelView } from '@/lib/agents/funnel-types';

type Json = { error?: string; funil?: FunnelView; funis?: Array<{ id: string; titulo: string }>; tarefaId?: string; avisos?: string[] };
const BRIEF = { objetivo: 'Captar contatos de empresas', oferta: 'Consulta gratuita sobre o certificado ideal', tipo: 'leads', duracaoDias: 30, ritmo: 'normal' };

/** O corpo das rotas lentas vem com espaços de keep-alive antes do JSON. */
const read = async (res: Response): Promise<{ text: string; json: Json }> => {
  const text = await res.text();
  return { text, json: JSON.parse(text) as Json };
};
const post = (body: unknown) => create(new Request('http://localhost/api/agentes/funil', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const patch = (id: string, body: unknown) => PATCH(new Request('http://localhost/x', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), ctx(id));

const goodAi = () => {
  const plan = planDeterministic({ ...BRIEF, tipo: 'leads', duracaoDias: 30, ritmo: 'normal' } as never);
  return JSON.stringify({ ...plan, titulo: 'Funil da IA para certificado', avisos: undefined });
};

beforeEach(() => {
  h.state.ws = 'ws-a';
  h.state.repo = memoryFunnelRepo();
  h.state.tasks = [];
  h.state.taskRows = [];
  h.state.memoria = '';
  h.state.asked = [];
  h.state.answer = goodAi();
  h.state.fail = null;
  h.state.taskFails = false;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('POST /api/agentes/funil', () => {
  it('gera com a IA pela tarefa funil-marketing, grava o funil rascunho e UMA tarefa aguardando aprovação; nada traz a chave', async () => {
    const res = await post({ briefing: BRIEF });
    const { text, json } = await read(res);
    expect(res.status).toBe(200);
    expect(json.error).toBeUndefined();
    expect(json.funil).toMatchObject({ titulo: 'Funil da IA para certificado', estado: 'rascunho', taskId: 'tarefa_1' });
    expect(json.funil?.etapas).toHaveLength(4);
    expect(json.funil?.briefing).toMatchObject({ objetivo: BRIEF.objetivo, tipo: 'leads', duracaoDias: 30, ritmo: 'normal' });
    expect(json.tarefaId).toBe('tarefa_1');
    expect(json.avisos).toEqual([]);

    expect(h.state.asked).toHaveLength(1);
    expect(h.state.asked[0]).toMatchObject({ task: 'funil-marketing', provider: 'gemini', json: true, workspaceId: 'ws-a' });
    expect(String(h.state.asked[0].user)).toContain('Oferta no fim do funil: Consulta gratuita sobre o certificado ideal');
    expect(String(h.state.asked[0].user)).toContain('EMPRESA: InterCert');

    expect(h.state.tasks).toHaveLength(1);
    expect(h.state.tasks[0]).toMatchObject({ workspaceId: 'ws-a', agent: 'arquiteto-de-funil', kind: 'funil', estado: 'aguardando_aprovacao', funnelId: json.funil?.id });
    expect(h.state.tasks[0].output).toMatchObject({ funnelId: json.funil?.id });
    // só planejou: nenhuma peça foi enviada à agência
    expect(json.funil?.pecas.every((p) => p.requestId === null && p.texto === null)).toBe(true);
    expect(text).not.toContain(SECRET);
    expect(text).not.toMatch(/api[_-]?key/i);
  });

  it('aceita o briefing solto no corpo e a IA pedida; leva a memória do cliente ao prompt', async () => {
    h.state.memoria = '<memoria>Evitar gírias</memoria>';
    const { json } = await read(await post({ ...BRIEF, provider: 'claude' }));
    expect(json.funil?.estado).toBe('rascunho');
    expect(h.state.asked[0]).toMatchObject({ provider: 'claude' });
    expect(String(h.state.asked[0].user)).toContain('<memoria>Evitar gírias</memoria>');
  });

  it('pedido inválido vai no corpo como erro em português e não chama a IA nem grava nada', async () => {
    for (const [body, pattern] of [
      [{ briefing: { oferta: 'x' } }, /objetivo/],
      [{ briefing: { objetivo: 'x' } }, /oferece/],
      [{ briefing: { ...BRIEF, duracaoDias: 3 } }, /7 a 60 dias/],
      [{ briefing: { ...BRIEF, tipo: 'viral' } }, /Tipo de funil inválido/],
      [{ briefing: BRIEF, provider: 'inexistente' }, /Modelo de IA inválido/]
    ] as const) {
      const { json } = await read(await post(body));
      expect(json.error).toMatch(pattern);
      expect(json.funil).toBeUndefined();
    }
    expect(h.state.asked).toHaveLength(0);
    expect(await h.state.repo.list('ws-a')).toEqual([]);
    expect(h.state.tasks).toHaveLength(0);
  });

  it('IA que falha: vale o modelo padrão com aviso, o funil e a tarefa são gravados e a mensagem do provedor não vaza', async () => {
    h.state.fail = new Error(`401 invalid key ${SECRET}`);
    const { text, json } = await read(await post({ briefing: BRIEF }));
    expect(json.funil?.estado).toBe('rascunho');
    expect(json.avisos).toHaveLength(1);
    expect(json.avisos?.[0]).toMatch(/modelo padrão/);
    expect(json.funil?.titulo).toBe(planDeterministic({ ...BRIEF, tipo: 'leads', duracaoDias: 30, ritmo: 'normal' } as never).titulo);
    expect(h.state.tasks).toHaveLength(1);
    expect(text).not.toContain(SECRET);
    expect(text).not.toMatch(/401/);
  });

  it('IA com plano inválido: vale o modelo padrão, com aviso', async () => {
    h.state.answer = JSON.stringify({ titulo: 'Só o título' });
    const { json } = await read(await post({ briefing: BRIEF }));
    expect(json.avisos?.[0]).toMatch(/não passou na conferência/);
    expect(json.funil?.pecas.length).toBeGreaterThanOrEqual(4);
  });

  it('o teto diário de gasto (429 da IA) vai no corpo e nada é gravado', async () => {
    const { ApiError } = await import('@/lib/api-error');
    h.state.fail = new ApiError('O teto diário de gasto com IA foi alcançado. Tente amanhã.', 429);
    const { json } = await read(await post({ briefing: BRIEF }));
    expect(json.error).toMatch(/teto diário/);
    expect(await h.state.repo.list('ws-a')).toEqual([]);
    expect(h.state.tasks).toHaveLength(0);
  });

  it('se a tarefa não puder ser criada, o erro é genérico e o funil recém-criado fica arquivado, sem a chave', async () => {
    h.state.taskFails = true;
    const { text, json } = await read(await post({ briefing: BRIEF }));
    expect(json.error).toBe('Erro interno no servidor.');
    expect(text).not.toContain(SECRET);
    const all = (h.state.repo as unknown as { dump(): FunnelView[] }).dump();
    expect(all).toHaveLength(1);
    expect(all[0].estado).toBe('arquivado');
  });
});

describe('GET /api/agentes/funil e /[id]', () => {
  it('lista os funis da empresa e abre um', async () => {
    const { json: created } = await read(await post({ briefing: BRIEF }));
    const listed = (await (await list()).json()) as Json;
    expect(listed.funis).toHaveLength(1);
    expect(listed.funis?.[0]).toMatchObject({ id: created.funil?.id, estado: 'rascunho', totalPecas: created.funil?.pecas.length, enviadas: 0 });
    const one = (await (await getOne(new Request('http://localhost/x'), ctx(created.funil!.id))).json()) as Json;
    expect(one.funil?.id).toBe(created.funil?.id);
  });

  it('INV-3: o funil de outra empresa não aparece na lista e dá 404 ao abrir, editar e arquivar', async () => {
    const { json: created } = await read(await post({ briefing: BRIEF }));
    const id = created.funil!.id;
    h.state.ws = 'ws-b';
    expect(((await (await list()).json()) as Json).funis).toEqual([]);
    for (const res of [await getOne(new Request('http://localhost/x'), ctx(id)), await patch(id, { titulo: 'invasão' }), await archive(new Request('http://localhost/x', { method: 'POST' }), ctx(id))]) {
      expect(res.status).toBe(404);
      expect(((await res.json()) as Json).error).toBe('Funil não encontrado.');
    }
    h.state.ws = 'ws-a';
    const mine = await h.state.repo.find('ws-a', id);
    expect(mine).toMatchObject({ titulo: created.funil?.titulo, estado: 'rascunho' });
  });

  it('um id que não parece id é 404, não erro de servidor', async () => {
    const res = await getOne(new Request('http://localhost/x'), ctx('../../etc/passwd'));
    expect(res.status).toBe(404);
  });
});

describe('PATCH /api/agentes/funil/[id]', () => {
  it('muda o título e as peças; erros de validação são 400 e funil arquivado é 409', async () => {
    const { json: created } = await read(await post({ briefing: BRIEF }));
    const funil = created.funil!;
    const res = await patch(funil.id, { titulo: 'Meu funil', pecas: [{ id: funil.pecas[0].id, cta: 'Fale agora', dia: 2 }] });
    expect(res.status).toBe(200);
    const edited = ((await res.json()) as Json).funil!;
    expect(edited.titulo).toBe('Meu funil');
    expect(edited.pecas[0]).toMatchObject({ cta: 'Fale agora', dia: 2 });

    const bad = await patch(funil.id, { pecas: [{ id: funil.pecas[0].id, dia: 99 }] });
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as Json).error).toMatch(/dia da peça vai de 1 a 30/);
    expect((await patch(funil.id, {})).status).toBe(400);
    expect((await patch(funil.id, 'texto')).status).toBe(400);

    await h.state.repo.updateMeta('ws-a', funil.id, { estado: 'arquivado' });
    expect((await patch(funil.id, { titulo: 'x' })).status).toBe(409);
  });
});

describe('POST /api/agentes/funil/[id]/arquivar', () => {
  it('arquiva o funil e recusa a tarefa que esperava na caixa', async () => {
    const { json: created } = await read(await post({ briefing: BRIEF }));
    const funil = created.funil!;
    h.state.taskRows.push({ id: funil.taskId!, workspaceId: 'ws-a', requestId: null, agent: 'arquiteto-de-funil', kind: 'funil', titulo: funil.titulo, output: { funnelId: funil.id }, estado: 'aguardando_aprovacao', nota: null, decididaEm: null, createdAt: new Date() });
    const res = await archive(new Request('http://localhost/x', { method: 'POST' }), ctx(funil.id));
    expect(res.status).toBe(200);
    expect(((await res.json()) as Json).funil?.estado).toBe('arquivado');
    expect(h.state.taskRows[0]).toMatchObject({ estado: 'recusada', nota: 'Funil arquivado pelo dono.' });
    // de novo: nada muda e continua 200
    expect((await archive(new Request('http://localhost/x', { method: 'POST' }), ctx(funil.id))).status).toBe(200);
  });
});
