// Rotas /api/midia (lista), /api/midia/atualizar (botão) e /api/jobs/coletar-posts (job) com o banco e a Meta simulados.
// Prova a lista só da empresa do pedido, a coleta pelo botão só dela, o job protegido pelo segredo, o token recusado
// marcando a conta, e que nenhuma resposta leva token nem o ID da mídia na Meta. Sem rede, sem banco e sem chave de API.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = Buffer.alloc(32, 8);
const TOKEN = 'EAAa-token-das-midias-' + 'y'.repeat(40);
const SECRET = 'segredo-do-job-das-midias';

const h = vi.hoisted(() => {
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 8).toString('base64');
  process.env.JOBS_SECRET = 'segredo-do-job-das-midias';
  type Media = Record<string, unknown> & { id: string; workspaceId: string; mediaId: string; publishedAt: Date };
  type Ins = Record<string, unknown> & { id: string; workspaceId: string; mediaRowId: string; collectedAt: Date; ok: boolean };
  const state = {
    media: [] as Media[],
    insights: [] as Ins[],
    pubs: [] as Array<{ id: string; workspaceId: string; estado: string; mediaId: string | null; publishedAt: Date }>,
    account: null as Record<string, unknown> | null,
    marked: [] as unknown[]
  };
  const insightsOf = (id: string) => state.insights.filter((i) => i.mediaRowId === id).sort((a, b) => b.collectedAt.getTime() - a.collectedAt.getTime());
  const prisma = {
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    instagramAccount: {
      findFirst: async () => state.account,
      findMany: async () => (state.account ? [{ workspaceId: state.account.workspaceId }] : []),
      updateMany: async (arg: unknown) => {
        state.marked.push(arg);
        return { count: 1 };
      }
    },
    publication: {
      findMany: async ({ where }: { where: { workspaceId: string; mediaId: { in: string[] } } }) =>
        state.pubs.filter((p) => p.workspaceId === where.workspaceId && p.estado === 'publicada' && p.mediaId && where.mediaId.in.includes(p.mediaId))
    },
    $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops),
    instagramMedia: {
      upsert: async ({ where, create, update }: { where: { workspaceId_mediaId: { workspaceId: string; mediaId: string } }; create: Record<string, unknown>; update: Record<string, unknown> }) => {
        const { workspaceId, mediaId } = where.workspaceId_mediaId;
        const old = state.media.find((m) => m.workspaceId === workspaceId && m.mediaId === mediaId);
        if (old) return Object.assign(old, update);
        const row = { id: `row${state.media.length + 1}`, ...create } as Media;
        state.media.push(row);
        return row;
      },
      findMany: async ({ where, take }: { where: { workspaceId: string; publishedAt?: { gte: Date } }; take: number }) =>
        state.media
          .filter((m) => m.workspaceId === where.workspaceId && (!where.publishedAt || m.publishedAt >= where.publishedAt.gte))
          .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
          .slice(0, take)
          .map((m) => ({ ...m, insights: insightsOf(m.id).slice(0, 1) }))
    },
    mediaInsight: {
      create: async ({ data }: { data: Omit<Ins, 'id'> }) => {
        state.insights.push({ id: `ins${state.insights.length + 1}`, ...data } as Ins);
        return data;
      },
      findMany: async ({ where }: { where: { workspaceId: string; mediaRowId: { in: string[] } } }) =>
        state.insights.filter((i) => i.workspaceId === where.workspaceId && where.mediaRowId.in.includes(i.mediaRowId)).sort((a, b) => a.collectedAt.getTime() - b.collectedAt.getTime())
    }
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { POST as job } from '@/app/api/jobs/coletar-posts/route';
import { GET } from '@/app/api/midia/route';
import { POST } from '@/app/api/midia/atualizar/route';
import { encryptToken } from '@/lib/publishing/token-vault';

const HOUR = 3600 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms);
const IG = '17841400000000001';

const rawMedia = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  media_type: 'IMAGE',
  media_product_type: 'FEED',
  permalink: `https://www.instagram.com/p/${id}/`,
  media_url: `https://cdn.example/${id}.jpg`,
  caption: `Legenda ${id}`,
  timestamp: ago(5 * HOUR).toISOString(),
  ...over
});
const insightsBody = (reach: number) => ({
  data: ['reach', 'views', 'saved', 'shares', 'likes', 'comments', 'total_interactions', 'profile_visits', 'follows'].map((name) => ({ name, period: 'lifetime', values: [{ value: name === 'reach' ? reach : 1 }] }))
});

/** A Meta simulada: a lista de mídias e os números de cada uma pelo caminho pedido. */
function meta(medias: unknown[], numbers: (path: string) => Response = () => new Response(JSON.stringify(insightsBody(321)), { status: 200 })) {
  return vi.fn(async (input: URL | RequestInfo) => {
    const url = new URL(String(input));
    if (url.pathname === `/${IG}/media`) return new Response(JSON.stringify({ data: medias }), { status: 200 });
    return numbers(url.pathname);
  });
}
const press = async () => JSON.parse(await (await POST()).text());
const runJob = async (secret = SECRET) => {
  const res = await job(new Request('http://localhost/api/jobs/coletar-posts', { method: 'POST', headers: { authorization: `Bearer ${secret}` } }));
  return { status: res.status, body: JSON.parse(await res.text()) };
};
const getJson = async () => (await GET()).json();

beforeEach(() => {
  h.state.media = [];
  h.state.insights = [];
  h.state.pubs = [];
  h.state.marked = [];
  h.state.account = { workspaceId: 'workspace-teste', igUserId: IG, username: 'conta', tokenCifrado: encryptToken(TOKEN, KEY), estado: 'conectada', motivo: null, createdAt: new Date() };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('POST /api/midia/atualizar (E10-REQ-16)', () => {
  it('lista a conta, grava as mídias (inclusive as de fora do painel), coleta os números e responde só com contagens', async () => {
    h.state.pubs.push({ id: 'pub-1', workspaceId: 'workspace-teste', estado: 'publicada', mediaId: 'meta-painel', publishedAt: ago(5 * HOUR) });
    const fetchMock = meta([rawMedia('meta-painel'), rawMedia('meta-celular', { media_type: 'VIDEO', media_product_type: 'REELS', thumbnail_url: 'https://cdn.example/capa.jpg' })]);
    vi.stubGlobal('fetch', fetchMock);
    const out = await press();
    expect(out).toMatchObject({ ok: true, contas: 1, listadas: 2, coletadas: 2, falhas: 0, contasRecusadas: 0 });
    expect(h.state.media).toHaveLength(2);
    expect(h.state.media.find((m) => m.mediaId === 'meta-painel')).toMatchObject({ publicationId: 'pub-1', workspaceId: 'workspace-teste', igUserId: IG, tipo: 'FEED' });
    expect(h.state.media.find((m) => m.mediaId === 'meta-celular')).toMatchObject({ tipo: 'REELS', thumbnailUrl: 'https://cdn.example/capa.jpg' });
    expect(h.state.insights).toHaveLength(2);
    expect(h.state.insights[0]).toMatchObject({ workspaceId: 'workspace-teste', ok: true, reach: 321 });
    expect(JSON.stringify(out)).not.toContain(TOKEN);
    // O token só viaja à Meta, no parâmetro access_token
    for (const call of fetchMock.mock.calls) expect(new URL(String(call[0])).searchParams.get('access_token')).toBe(TOKEN);
  });

  it('dois cliques seguidos: o segundo pula as mídias e a Meta não é chamada em dobro para os números', async () => {
    const fetchMock = meta([rawMedia('a')]);
    vi.stubGlobal('fetch', fetchMock);
    expect(await press()).toMatchObject({ coletadas: 1, puladas: 0 });
    expect(await press()).toMatchObject({ coletadas: 0, puladas: 1 });
    expect(h.state.insights).toHaveLength(1);
    expect(fetchMock.mock.calls.filter((c) => String(c[0]).includes('/insights'))).toHaveLength(1);
  });

  it('E10-REQ-11: a Meta recusa o token (190): a conta é marcada, nada é coletado e a resposta não leva o token', async () => {
    const body = { error: { message: `Error validating access token: Session has expired ${TOKEN}`, code: 190 } };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 401 })));
    const out = await press();
    expect(out).toMatchObject({ contasRecusadas: 1, listadas: 0, coletadas: 0 });
    expect(h.state.marked).toHaveLength(1);
    expect(JSON.stringify(h.state.marked)).toContain('vencida');
    expect(JSON.stringify(h.state.marked)).not.toContain(TOKEN);
    expect(JSON.stringify(out)).not.toContain(TOKEN);
    expect(h.state.insights).toHaveLength(0);
  });

  it('sem conta conectada: nada é chamado', async () => {
    h.state.account = null;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await press()).toMatchObject({ ok: true, contas: 0, coletadas: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('GET /api/midia (E10-REQ-12, E10-REQ-13)', () => {
  it('sem mídias: lista vazia', async () => {
    expect(await getJson()).toEqual({ posts: [] });
  });

  it('lista só as mídias da empresa do pedido, mais recentes primeiro, com a última coleta e a série', async () => {
    vi.stubGlobal('fetch', meta([rawMedia('velha', { timestamp: ago(30 * HOUR).toISOString() }), rawMedia('nova')]));
    await press();
    h.state.media.push({ id: 'fora', workspaceId: 'outra-empresa', mediaId: 'de-outra', publishedAt: ago(HOUR), tipo: 'FEED', legenda: 'não pode aparecer' });
    // Mais uma coleta da nova, com outro alcance, para formar a série
    h.state.insights.push({ id: 'extra', workspaceId: 'workspace-teste', mediaRowId: h.state.media.find((m) => m.mediaId === 'nova')!.id, collectedAt: new Date(Date.now() + HOUR), ok: true, motivo: null, reach: 500, totalInteractions: 9 });
    const body = await getJson();
    expect(body.posts).toHaveLength(2);
    const [nova, velha] = body.posts;
    expect(nova.legenda).toBe('Legenda nova');
    expect(velha.legenda).toBe('Legenda velha');
    expect(nova.origem).toBe('instagram');
    expect(nova.ultima.valores.reach).toBe(500);
    expect(nova.serie.map((p: { reach: number }) => p.reach)).toEqual([321, 500]);
    expect(JSON.stringify(body)).not.toContain('não pode aparecer');
  });

  it('E10-REQ-07: coleta sem números aparece como tentativa sem valores, nunca como zero', async () => {
    vi.stubGlobal('fetch', meta([rawMedia('a')], () => new Response(JSON.stringify({ data: [] }), { status: 200 })));
    expect(await press()).toMatchObject({ coletadas: 0, falhas: 1 });
    const [post] = (await getJson()).posts;
    expect(post.ultima).toBeNull();
    expect(post.serie).toEqual([]);
    expect(post.tentativa).toMatchObject({ ok: false, motivo: expect.stringContaining('Sem números') });
  });

  it('INV-2: a resposta não leva token nem o ID da mídia na Meta', async () => {
    h.state.pubs.push({ id: 'pub-1', workspaceId: 'workspace-teste', estado: 'publicada', mediaId: 'id-secreto-da-meta', publishedAt: ago(HOUR) });
    vi.stubGlobal('fetch', meta([rawMedia('id-secreto-da-meta', { caption: 'Legenda comum', permalink: 'https://www.instagram.com/p/CODIGO/', media_url: 'https://cdn.example/foto.jpg' })]));
    await press();
    const text = JSON.stringify(await getJson());
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain('id-secreto-da-meta');
    expect(text).not.toContain(IG);
    expect(text).not.toContain('tokenCifrado');
    expect(text).toContain('"origem":"painel"');
  });
});

describe('POST /api/jobs/coletar-posts', () => {
  it('sem o segredo certo: 401 e nada é consultado', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await job(new Request('http://localhost/x', { method: 'POST' }))).status).toBe(401);
    expect((await runJob('errado')).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('com o segredo: percorre as empresas com conta e responde só com contagens', async () => {
    vi.stubGlobal('fetch', meta([rawMedia('a'), rawMedia('b')]));
    const { status, body } = await runJob();
    expect(status).toBe(200);
    expect(body).toMatchObject({ ok: true, contas: 1, listadas: 2, coletadas: 2 });
    expect(JSON.stringify(body)).not.toContain(TOKEN);
    expect(JSON.stringify(body)).not.toContain(SECRET);
  });
});
