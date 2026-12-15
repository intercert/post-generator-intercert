// Rota do job de insights, com o banco e a Meta simulados: sem o segredo nada é consultado, e a resposta traz só
// contagens. Sem rede, sem banco e sem chave de API de verdade.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = Buffer.alloc(32, 4);
const TOKEN = 'EAAa-token-do-job-' + 'q'.repeat(40);

const h = vi.hoisted(() => {
  process.env.JOBS_SECRET = 'segredo-do-job-de-teste';
  const state = { findMany: 0, accountFinds: 0, created: [] as Array<Record<string, unknown>>, rows: [] as Array<Record<string, unknown>>, account: null as Record<string, unknown> | null };
  const prisma = {
    publication: {
      findMany: async () => {
        state.findMany++;
        return state.rows;
      }
    },
    postInsight: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        state.created.push(data);
        return data;
      }
    },
    instagramAccount: {
      findFirst: async () => {
        state.accountFinds++;
        return state.account;
      },
      findUnique: async () => {
        state.accountFinds++;
        return state.account;
      }
    }
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));

import { POST } from '@/app/api/jobs/coletar-insights/route';
import { encryptToken } from '@/lib/publishing/token-vault';

const call = (authorization?: string) =>
  POST(new Request('http://localhost/api/jobs/coletar-insights', { method: 'POST', headers: authorization ? { authorization } : {} }));

beforeEach(() => {
  process.env.JOBS_SECRET = 'segredo-do-job-de-teste';
  process.env.TOKEN_ENCRYPTION_KEY = KEY.toString('base64');
  h.state.findMany = 0;
  h.state.accountFinds = 0;
  h.state.created = [];
  h.state.rows = [];
  h.state.account = null;
});
afterEach(() => vi.restoreAllMocks());

describe('POST /api/jobs/coletar-insights (E03-REQ-05)', () => {
  it('sem o segredo: 401, e nem as publicações nem as contas são consultadas', async () => {
    for (const header of [undefined, 'Bearer errado', 'segredo-do-job-de-teste']) {
      const res = await call(header);
      expect(res.status, String(header)).toBe(401);
      expect(await res.json()).toEqual({ error: 'Não autorizado.' });
    }
    expect(h.state).toMatchObject({ findMany: 0, accountFinds: 0, created: [] });
  });

  it('JOBS_SECRET não configurado: 503 explicando, sem consultar nada', async () => {
    delete process.env.JOBS_SECRET;
    const res = await call('Bearer qualquer');
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain('JOBS_SECRET');
    expect(h.state.findMany).toBe(0);
  });

  it('com o segredo certo e nada a coletar: só contagens zeradas', async () => {
    const res = await call('Bearer segredo-do-job-de-teste');
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(JSON.parse(text)).toEqual({ ok: true, coletadas: 0, falhas: 0, puladas: 0, adiadas: 0 });
    expect(text).not.toContain('segredo-do-job-de-teste');
    expect(h.state.findMany).toBe(1);
  });

  it('com um post publicado: lê na Meta com o token da conta, grava a linha e responde sem token nem ID', async () => {
    h.state.rows = [
      { id: 'pub1', workspaceId: 'w1', igUserId: 'ig-1', mediaId: 'media-1', publishedAt: new Date(Date.now() - 3600 * 1000), insights: [] }
    ];
    h.state.account = { workspaceId: 'w1', igUserId: 'ig-1', username: 'conta', tokenCifrado: encryptToken(TOKEN, KEY), estado: 'conectada', motivo: null, createdAt: new Date() };
    const data = ['reach', 'saved', 'shares', 'likes', 'comments', 'total_interactions'].map((name, i) => ({ name, period: 'lifetime', values: [{ value: i }] }));
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ data }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await call('Bearer segredo-do-job-de-teste');
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ ok: true, coletadas: 1, falhas: 0, puladas: 0, adiadas: 0 });
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain('media-1');
    expect(h.state.created).toHaveLength(1);
    expect(h.state.created[0]).toMatchObject({ workspaceId: 'w1', publicationId: 'pub1', ok: true, reach: 0, saved: 1, totalInteractions: 5 });
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toContain('/media-1/insights');
    vi.unstubAllGlobals();
  });
});
