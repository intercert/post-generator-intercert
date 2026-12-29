// Rotas do Gerente de publicação com o banco simulado: pedir o plano grava UMA tarefa aguardando o dono e NÃO agenda nada;
// só aprovar (o clique do dono, pela rota de Aprovações) chama o agendador. Sem rede, sem banco, sem Meta e sem chave real.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';

const SECRET_TOKEN = 'v1:TOKEN-CIFRADO-SECRETO-' + 'x'.repeat(30);

const h = vi.hoisted(() => {
  const state = {
    tasks: [] as Array<Record<string, unknown>>,
    postRow: { formatId: 'instagram-feed-quadrado', imageProvider: 'gemini', imageBytes: 1234 } as null | { formatId: string; imageProvider: string; imageBytes: number },
    account: null as null | Record<string, unknown>,
    blocking: null as null | { estado: string },
    schedule: [] as Array<Record<string, unknown>>,
    cancelled: [] as string[],
    scheduleError: null as null | Error,
    decideRace: false
  };
  return { state };
});

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/publishing/media-repo', () => ({ prismaMediaRepo: () => ({}) }));
vi.mock('@/lib/publishing/media-insights', () => ({ listMedia: async () => [] }));
// O fluxo existente de agendar: aqui é um espião. Nada chama a Meta nem grava publicação.
vi.mock('@/lib/publishing/schedule', () => ({
  schedulePost: async (args: Record<string, unknown>) => {
    h.state.schedule.push({ date: args.date, slot: args.slot, agendarPara: args.agendarPara });
    if (h.state.scheduleError) throw h.state.scheduleError;
    return { id: 'pub1', estado: 'agendada', motivo: null, mediaId: null, approvedAt: '2026-12-17T15:00:00.000Z', agendadaPara: args.agendarPara, publishedAt: null };
  },
  cancelSchedule: async (_repo: unknown, _ws: string, id: string) => {
    h.state.cancelled.push(id);
    return {};
  }
}));
vi.mock('@/lib/prisma', () => {
  const s = h.state;
  let n = 0;
  const match = (row: Record<string, unknown>, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => row[k] === v);
  const prisma = {
    workspace: { upsert: async () => ({ id: 'ws1' }) },
    $queryRaw: async () => (s.postRow ? [s.postRow] : []),
    instagramAccount: { findFirst: async () => s.account },
    publication: { findFirst: async () => s.blocking },
    agentTask: {
      findMany: async ({ where }: { where: Record<string, unknown> }) => s.tasks.filter((t) => match(t, where)),
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data, id: `t${++n}`, createdAt: new Date('2026-12-17T15:00:00Z'), nota: null, decididaEm: null, requestId: null };
        s.tasks.push(row);
        return row;
      },
      findFirst: async ({ where }: { where: Record<string, unknown> }) => s.tasks.find((t) => match(t, where)) ?? null,
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        if (s.decideRace) return { count: 0 };
        const found = s.tasks.filter((t) => match(t, where));
        found.forEach((t) => Object.assign(t, data));
        return { count: found.length };
      }
    }
  };
  return { getPrisma: () => prisma };
});

import { GET, POST } from '@/app/api/agentes/publicacao/route';
import { POST as DECIDE } from '@/app/api/agentes/aprovacoes/[id]/route';

const call = (body: unknown) => POST(new Request('http://x/api/agentes/publicacao', { method: 'POST', body: JSON.stringify(body) }));
const get = (query: string) => GET(new Request(`http://x/api/agentes/publicacao?${query}`));
const decide = (id: string, body: unknown) => DECIDE(new Request(`http://x/api/agentes/aprovacoes/${id}`, { method: 'POST', body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
type Body = Record<string, unknown> & { plano?: { tarefaId: string; quando: string; motivo: string } & Record<string, unknown>; error?: string };
const read = async (res: Response) => JSON.parse(await res.text()) as Body;

// Uma data bem à frente, para o teste valer em qualquer dia em que rode
const DAY = (() => {
  const d = new Date(Date.now() + 30 * 24 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
})();

beforeEach(() => {
  const s = h.state;
  s.tasks = [];
  s.postRow = { formatId: 'instagram-feed-quadrado', imageProvider: 'gemini', imageBytes: 1234 };
  s.account = { igUserId: '1784', username: 'intercert', tokenCifrado: SECRET_TOKEN, estado: 'conectada', motivo: null, createdAt: new Date('2026-12-01T00:00:00Z') };
  s.blocking = null;
  s.schedule = [];
  s.cancelled = [];
  s.scheduleError = null;
  s.decideRace = false;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('POST /api/agentes/publicacao', () => {
  it('cria o plano como tarefa aguardando o dono e NÃO agenda nem publica', async () => {
    const res = await call({ date: DAY, slot: 1 });
    const body = await read(res);
    expect(res.status).toBe(201);
    expect(body.plano).toMatchObject({ date: DAY, slot: 1, tarefaId: expect.any(String) });
    expect(body.plano?.quando).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:00:00-03:00$/);
    expect(body.plano?.motivo).toContain('Sem histórico suficiente');
    expect(h.state.tasks).toHaveLength(1);
    expect(h.state.tasks[0]).toMatchObject({ agent: 'gerente-de-publicacao', kind: 'publicacao', estado: 'aguardando_aprovacao', workspaceId: 'ws1', input: { date: DAY, slot: 1 } });
    // Criar o plano nunca chama o agendador
    expect(h.state.schedule).toHaveLength(0);
    expect(h.state.cancelled).toHaveLength(0);
  });

  it('um plano esperando por post: o segundo pedido dá 409 e não cria outra tarefa', async () => {
    expect((await call({ date: DAY, slot: 1 })).status).toBe(201);
    const second = await call({ date: DAY, slot: 1 });
    expect(second.status).toBe(409);
    expect((await read(second)).error).toContain('Já existe um plano');
    expect(h.state.tasks).toHaveLength(1);
    expect((await call({ date: DAY, slot: 2 })).status).toBe(201);
  });

  it('sem arte ou sem conta: 422 com o motivo e o caminho, e nada é gravado', async () => {
    h.state.postRow = null;
    const noArt = await call({ date: DAY, slot: 1 });
    expect(noArt.status).toBe(422);
    expect(await read(noArt)).toMatchObject({ error: expect.stringContaining('Falta a arte'), bloqueio: { codigo: 'sem_arte', caminho: { href: `/?data=${DAY}&pos=1` } } });
    h.state.postRow = { formatId: 'instagram-feed-quadrado', imageProvider: 'gemini', imageBytes: 0 };
    expect((await call({ date: DAY, slot: 1 })).status).toBe(422);
    h.state.postRow = { formatId: 'instagram-feed-quadrado', imageProvider: 'gemini', imageBytes: 99 };
    h.state.account = null;
    const noAccount = await read(await call({ date: DAY, slot: 1 }));
    expect(noAccount.error).toContain('Conecte o Instagram');
    expect(h.state.tasks).toHaveLength(0);
    expect(h.state.schedule).toHaveLength(0);
  });

  it('corpo inválido: 400', async () => {
    expect((await call({ date: 'ontem', slot: 1 })).status).toBe(400);
    expect((await call({ date: DAY, slot: 7 })).status).toBe(400);
    expect((await POST(new Request('http://x/api/agentes/publicacao', { method: 'POST', body: '[]' }))).status).toBe(400);
  });

  it('nenhuma resposta traz o token da conta', async () => {
    const texts = [await (await call({ date: DAY, slot: 1 })).text(), await (await call({ date: DAY, slot: 1 })).text(), await (await get(`date=${DAY}&slot=1`)).text()];
    h.state.account = { ...h.state.account!, estado: 'vencida' };
    texts.push(await (await call({ date: DAY, slot: 2 })).text(), await (await get(`date=${DAY}&slot=2`)).text());
    for (const text of texts) expect(text).not.toMatch(/TOKEN-CIFRADO|v1:|1784/);
  });
});

describe('GET /api/agentes/publicacao', () => {
  it('sem plano e sem bloqueio, devolve os dois vazios (o botão aparece)', async () => {
    expect(await read(await get(`date=${DAY}&slot=1`))).toEqual({ plano: null, bloqueio: null });
  });

  it('devolve o plano que espera, e o bloqueio quando não dá para pedir', async () => {
    await call({ date: DAY, slot: 1 });
    expect(await read(await get(`date=${DAY}&slot=1`))).toMatchObject({ plano: { date: DAY, tarefaId: expect.any(String) }, bloqueio: null });
    h.state.blocking = { estado: 'agendada' };
    expect(await read(await get(`date=${DAY}&slot=2`))).toMatchObject({ plano: null, bloqueio: { codigo: 'ja_agendado' } });
  });

  it('data inválida: 400', async () => {
    expect((await get('date=x')).status).toBe(400);
  });
});

describe('aprovar o plano (o clique do dono)', () => {
  const plan = async () => (await read(await call({ date: DAY, slot: 1 }))).plano!;

  it('só aprovar chama o agendador, com o horário do plano, e a tarefa fica aprovada', async () => {
    const p = await plan();
    expect(h.state.schedule).toHaveLength(0);
    const res = await decide(`tarefa:${p.tarefaId}`, { acao: 'aprovar' });
    expect(res.status).toBe(200);
    expect(h.state.schedule).toEqual([{ date: DAY, slot: 1, agendarPara: p.quando }]);
    expect(h.state.tasks[0]).toMatchObject({ estado: 'aprovada' });
  });

  it('o horário editado pelo dono vale no lugar do plano e fica gravado', async () => {
    const p = await plan();
    const res = await decide(`tarefa:${p.tarefaId}`, { acao: 'aprovar', edicao: { quando: `${DAY}T09:30` } });
    expect(res.status).toBe(200);
    expect(h.state.schedule[0]).toMatchObject({ agendarPara: `${DAY}T09:30:00-03:00` });
    expect((h.state.tasks[0].output as Record<string, unknown>).quando).toBe(`${DAY}T09:30:00-03:00`);
  });

  it('o agendador recusou: a resposta é o motivo (422) e a tarefa continua aguardando, sem nada gravado', async () => {
    const p = await plan();
    h.state.scheduleError = new ApiError('A conta do Instagram está vencida. Conecte-a de novo em Ajustes > Instagram.', 400);
    const res = await decide(`tarefa:${p.tarefaId}`, { acao: 'aprovar' });
    expect(res.status).toBe(422);
    expect((await read(res)).error).toContain('vencida');
    expect(h.state.tasks[0]).toMatchObject({ estado: 'aguardando_aprovacao' });
    expect(h.state.tasks[0].decididaEm).toBeNull();
    h.state.scheduleError = new ApiError('Este post já está agendado.', 409);
    expect((await decide(`tarefa:${p.tarefaId}`, { acao: 'aprovar' })).status).toBe(409);
    expect(h.state.tasks[0]).toMatchObject({ estado: 'aguardando_aprovacao' });
  });

  it('outra decisão chegou no meio: o agendamento é desfeito', async () => {
    const p = await plan();
    h.state.decideRace = true;
    const res = await decide(`tarefa:${p.tarefaId}`, { acao: 'aprovar' });
    expect(res.status).toBe(409);
    expect(h.state.cancelled).toEqual(['pub1']);
  });

  it('recusar só muda o estado e guarda a nota: não chama o agendador', async () => {
    const p = await plan();
    const res = await decide(`tarefa:${p.tarefaId}`, { acao: 'recusar', motivo: 'Prefiro de manhã' });
    expect(res.status).toBe(200);
    expect(h.state.schedule).toHaveLength(0);
    expect(h.state.tasks[0]).toMatchObject({ estado: 'recusada', nota: 'Prefiro de manhã' });
  });
});
