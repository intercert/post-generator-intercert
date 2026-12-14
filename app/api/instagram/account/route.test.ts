// Teste da rota /api/instagram/account com o banco (Prisma) e a Meta simulados: sem rede, sem banco e sem chave de verdade.
// Prova o que importa para o dono: o token nunca volta na resposta e nada é gravado quando a conexão falha.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN = 'EAAa-token-de-teste-' + 'k'.repeat(40);
const ID = '17841400000000001';

const h = vi.hoisted(() => {
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 3).toString('base64');
  const rows: Array<Record<string, unknown>> = [];
  const select = (row: Record<string, unknown>) => ({
    igUserId: row.igUserId,
    username: row.username,
    tokenCifrado: row.tokenCifrado,
    estado: 'conectada',
    motivo: null,
    createdAt: new Date('2026-12-14T12:00:00Z')
  });
  const prisma = {
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    instagramAccount: {
      findFirst: async ({ where }: { where: { workspaceId: string } }) => {
        const row = rows.find((r) => r.workspaceId === where.workspaceId);
        return row ? select(row) : null;
      },
      deleteMany: async ({ where }: { where: { workspaceId: string } }) => {
        for (let i = rows.length - 1; i >= 0; i--) if (rows[i].workspaceId === where.workspaceId) rows.splice(i, 1);
        return { count: 0 };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => {
        rows.push(data);
        return select(data);
      }
    },
    $transaction: async (ops: Array<Promise<unknown>>) => Promise.all(ops)
  };
  return { rows, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { DELETE, GET, PUT } from '@/app/api/instagram/account/route';

const put = (body: unknown) =>
  PUT(new Request('http://localhost/api/instagram/account', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));

const metaReply = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  h.rows.length = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('/api/instagram/account', () => {
  it('sem conta: GET diz que não está conectada', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ conectada: false });
  });

  it('E01-REQ-01/02: conecta, grava o token cifrado e a resposta não o traz', async () => {
    vi.stubGlobal('fetch', metaReply(200, { id: ID, username: 'intercertsolucoes' }));
    const res = await put({ token: TOKEN, igUserId: ID });
    const text = await res.text();

    expect(res.status).toBe(200);
    expect(JSON.parse(text)).toMatchObject({ conectada: true, username: 'intercertsolucoes', estado: 'conectada' });
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain('tokenCifrado');

    expect(h.rows).toHaveLength(1);
    expect(String(h.rows[0].tokenCifrado)).not.toContain(TOKEN);

    // O que o GET devolve depois também não traz o token
    const seen = await (await GET()).text();
    expect(seen).not.toContain(TOKEN);
    expect(seen).toContain('intercertsolucoes');
  });

  it('E01-REQ-03: a Meta devolve outro ID, 400 e nada gravado', async () => {
    vi.stubGlobal('fetch', metaReply(200, { id: '999', username: 'outra' }));
    const res = await put({ token: TOKEN, igUserId: ID });
    expect(res.status).toBe(400);
    expect(h.rows).toHaveLength(0);
  });

  it('E01-REQ-04: a Meta recusa o token, 400 com o motivo, sem o token, e nada gravado', async () => {
    vi.stubGlobal('fetch', metaReply(400, { error: { message: 'Invalid OAuth access token', code: 190 } }));
    const res = await put({ token: TOKEN, igUserId: ID });
    const text = await res.text();
    expect(res.status).toBe(400);
    expect(text).toContain('190');
    expect(text).not.toContain(TOKEN);
    expect(h.rows).toHaveLength(0);
  });

  it('E01-REQ-09: sem a chave de cifra, 503 e a Meta nem é consultada', async () => {
    const saved = process.env.TOKEN_ENCRYPTION_KEY;
    delete process.env.TOKEN_ENCRYPTION_KEY;
    const fetchMock = metaReply(200, { id: ID, username: 'x' });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const res = await put({ token: TOKEN, igUserId: ID });
      expect(res.status).toBe(503);
      expect(await res.text()).toContain('TOKEN_ENCRYPTION_KEY');
      expect(fetchMock).not.toHaveBeenCalled();
      expect(h.rows).toHaveLength(0);
    } finally {
      process.env.TOKEN_ENCRYPTION_KEY = saved;
    }
  });

  it('E01-REQ-06: DELETE apaga a conta e o estado volta a não conectada', async () => {
    vi.stubGlobal('fetch', metaReply(200, { id: ID, username: 'intercertsolucoes' }));
    await put({ token: TOKEN, igUserId: ID });
    const res = await DELETE();
    expect(await res.json()).toEqual({ conectada: false });
    expect(h.rows).toHaveLength(0);
    expect(await (await GET()).json()).toEqual({ conectada: false });
  });

  it('corpo sem token: 400', async () => {
    const res = await put({ igUserId: ID });
    expect(res.status).toBe(400);
  });
});
