// Rotas da memória do cliente com o banco simulado: listar (guardadas e propostas), criar, editar, guardar e remover, tudo
// por empresa (item de outra empresa é 404 e não muda), contagem de propostas e nenhuma resposta com chave. Sem rede nem banco.
import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown> & { id: string; workspaceId: string };

const h = vi.hoisted(() => {
  process.env.OPENAI_API_KEY = 'sk-SEGREDO-openai-123';
  process.env.ANTHROPIC_API_KEY = 'sk-ant-SEGREDO-claude-789';
  process.env.TOKEN_ENCRYPTION_KEY = 'SEGREDO-cofre-000';
  return { state: { rows: [] as Row[], active: 'ws1', seq: 0, workspaces: ['ws1', 'ws2'] } };
});

vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));
vi.mock('@/lib/db', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/lib/db')>()), currentWorkspaceId: async () => h.state.active }));
vi.mock('@/lib/prisma', () => {
  const s = h.state;
  const match = (row: Row, where: Record<string, unknown>) => Object.entries(where).every(([k, v]) => (typeof v === 'object' && v !== null ? matchOp(row[k], v as Record<string, unknown>) : row[k] === v));
  const matchOp = (value: unknown, op: Record<string, unknown>) => ('in' in op ? (op.in as unknown[]).includes(value) : 'not' in op ? value !== op.not : false);
  const prisma = {
    workspace: { findMany: async () => s.workspaces.map((id) => ({ id })) },
    clientMemory: {
      findMany: async ({ where }: { where: Record<string, unknown> }) => s.rows.filter((r) => match(r, where)).sort((a, b) => (b.createdAt as Date).getTime() - (a.createdAt as Date).getTime()),
      findFirst: async ({ where }: { where: Record<string, unknown> }) => s.rows.find((r) => match(r, where)) ?? null,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { ...data, id: `m${++s.seq}`, createdAt: new Date(2026, 11, 17, 10, s.seq), updatedAt: new Date() } as unknown as Row;
        s.rows.push(row);
        return row;
      },
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        const found = s.rows.filter((r) => match(r, where));
        found.forEach((r) => Object.assign(r, data));
        return { count: found.length };
      },
      deleteMany: async ({ where }: { where: Record<string, unknown> }) => {
        const before = s.rows.length;
        s.rows = s.rows.filter((r) => !match(r, where));
        return { count: before - s.rows.length };
      },
      groupBy: async ({ where }: { where: Record<string, unknown> }) => {
        const counts = new Map<string, number>();
        s.rows.filter((r) => match(r, where)).forEach((r) => counts.set(r.workspaceId, (counts.get(r.workspaceId) ?? 0) + 1));
        return [...counts].map(([workspaceId, n]) => ({ workspaceId, _count: { _all: n } }));
      }
    }
  };
  return { getPrisma: () => prisma };
});

import { GET, POST } from './route';
import { PATCH } from './[id]/route';
import { POST as REMOVE } from './[id]/remover/route';
import { GET as PENDING } from './pendentes/route';

const json = (method: string, body?: unknown) => new Request('http://localhost/api/agentes/memoria', { method, headers: { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const seed = (over: Partial<Row>): Row => {
  const row = { id: `s${++h.state.seq}`, workspaceId: 'ws1', tipo: 'preferencia', texto: 'Falar de forma simples', origem: 'dono', ativo: true, createdAt: new Date(2026, 11, 1, 10, h.state.seq), updatedAt: new Date(), ...over } as Row;
  h.state.rows.push(row);
  return row;
};

beforeEach(() => {
  h.state.rows = [];
  h.state.active = 'ws1';
  h.state.seq = 0;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('GET /api/agentes/memoria', () => {
  it('lista as guardadas e as propostas SÓ do cliente ativo, sem workspaceId nem chave', async () => {
    seed({ id: 'a', texto: 'Falar de forma simples' });
    seed({ id: 'off', texto: 'Desligada pelo dono', ativo: false });
    seed({ id: 'p', texto: 'Muito informal', tipo: 'evitar', origem: 'recusa', ativo: false });
    seed({ id: 'outro', workspaceId: 'ws2', texto: 'Segredo do outro cliente' });
    const res = await GET();
    const text = await res.text();
    const body = JSON.parse(text);
    expect(res.status).toBe(200);
    expect(body.guardadas.map((i: { id: string }) => i.id).sort()).toEqual(['a', 'off']);
    expect(body.propostas.map((i: { id: string }) => i.id)).toEqual(['p']);
    expect(body.propostas[0]).toMatchObject({ origemRotulo: 'Veio de uma recusa sua', ativo: false });
    expect(text).not.toContain('Segredo do outro cliente');
    expect(text).not.toContain('workspaceId');
    expect(text).not.toMatch(/SEGREDO|sk-|token/i);
  });
  it('cliente sem nada aprendido devolve listas vazias', async () => {
    expect(await (await GET()).json()).toEqual({ guardadas: [], propostas: [] });
  });
});

describe('POST /api/agentes/memoria', () => {
  it('cria um item do dono, ligado, no cliente ativo', async () => {
    h.state.active = 'ws2';
    const res = await POST(json('POST', { tipo: 'evitar', texto: '  Gírias e emojis ' }));
    expect(res.status).toBe(201);
    expect((await res.json()).item).toMatchObject({ tipo: 'evitar', texto: 'Gírias e emojis', origem: 'dono', ativo: true });
    expect(h.state.rows[0]).toMatchObject({ workspaceId: 'ws2', origem: 'dono', ativo: true });
  });
  it('recusa texto curto, HTML, tipo inválido e corpo inválido', async () => {
    for (const body of [{ tipo: 'evitar', texto: 'ab' }, { tipo: 'evitar', texto: '<img src=x onerror=alert(1)>' }, { tipo: 'regra', texto: 'Texto válido' }, { texto: 'Texto válido' }]) {
      expect((await POST(json('POST', body))).status).toBe(400);
    }
    expect((await POST(new Request('http://localhost/x', { method: 'POST', body: 'nao json' }))).status).toBe(400);
    expect(h.state.rows).toHaveLength(0);
  });
});

describe('PATCH /api/agentes/memoria/[id]', () => {
  it('edita texto e tipo, liga e desliga', async () => {
    seed({ id: 'a' });
    expect((await (await PATCH(json('PATCH', { texto: 'Texto novo aqui', tipo: 'tom' }), ctx('a'))).json()).item).toMatchObject({ texto: 'Texto novo aqui', tipo: 'tom' });
    expect((await (await PATCH(json('PATCH', { ativo: false }), ctx('a'))).json()).item.ativo).toBe(false);
  });
  it('"guardar" aceita a proposta: liga e passa a ser do dono', async () => {
    seed({ id: 'p', origem: 'recusa', ativo: false, tipo: 'evitar' });
    const res = await PATCH(json('PATCH', { guardar: true }), ctx('p'));
    expect((await res.json()).item).toMatchObject({ ativo: true, origem: 'dono' });
    expect(h.state.rows[0]).toMatchObject({ ativo: true, origem: 'dono' });
  });
  it('item de outra empresa é 404 e nada muda', async () => {
    seed({ id: 'x', workspaceId: 'ws2', texto: 'Texto do outro cliente', ativo: false, origem: 'recusa' });
    for (const body of [{ texto: 'Invadido aqui' }, { guardar: true }, { ativo: true }]) {
      expect((await PATCH(json('PATCH', body), ctx('x'))).status).toBe(404);
    }
    expect(h.state.rows[0]).toMatchObject({ texto: 'Texto do outro cliente', ativo: false, origem: 'recusa' });
  });
  it('corpo vazio ou inválido é 400; guardar o que já está guardado é 409', async () => {
    seed({ id: 'a' });
    expect((await PATCH(json('PATCH', {}), ctx('a'))).status).toBe(400);
    expect((await PATCH(json('PATCH', { texto: 'a' }), ctx('a'))).status).toBe(400);
    expect((await PATCH(json('PATCH', { guardar: true }), ctx('a'))).status).toBe(409);
  });
});

describe('POST /api/agentes/memoria/[id]/remover', () => {
  it('apaga só a linha da memória (também "Descartar" uma proposta)', async () => {
    seed({ id: 'a' });
    seed({ id: 'p', origem: 'recusa', ativo: false });
    expect((await REMOVE(json('POST'), ctx('p'))).status).toBe(200);
    expect(h.state.rows.map((r) => r.id)).toEqual(['a']);
  });
  it('item de outra empresa é 404 e continua lá', async () => {
    seed({ id: 'x', workspaceId: 'ws2' });
    const res = await REMOVE(json('POST'), ctx('x'));
    expect(res.status).toBe(404);
    expect(h.state.rows).toHaveLength(1);
  });
});

describe('GET /api/agentes/memoria/pendentes', () => {
  it('conta só as propostas esperando, por cliente, sem texto', async () => {
    seed({ id: 'a' });
    seed({ id: 'off', ativo: false, origem: 'dono' });
    seed({ id: 'p1', ativo: false, origem: 'recusa', texto: 'Texto da proposta um' });
    seed({ id: 'p2', ativo: false, origem: 'recusa', texto: 'Texto da proposta dois' });
    seed({ id: 'p3', workspaceId: 'ws2', ativo: false, origem: 'recusa', texto: 'Texto da proposta três' });
    const res = await PENDING();
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ pendentes: { ws1: 2, ws2: 1 } });
    expect(text).not.toContain('Texto da proposta');
  });
});
