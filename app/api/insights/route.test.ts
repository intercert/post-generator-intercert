// Rotas /api/insights (lista) e /api/insights/atualizar (botão) com o banco e a Meta simulados. Prova a lista só da
// empresa do pedido, o botão que coleta só dela e sem repetir a Meta em dobro, e que nada vaza token nem ID da mídia.
// Sem rede, sem banco e sem chave de API de verdade.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = Buffer.alloc(32, 6);
const TOKEN = 'EAAa-token-das-rotas-' + 'z'.repeat(40);

const h = vi.hoisted(() => {
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 6).toString('base64');
  type Pub = { id: string; workspaceId: string; estado: string; date: string; slot: number; igUserId: string; mediaId: string | null; legenda: string; publishedAt: Date | null };
  type Ins = { id: string; workspaceId: string; publicationId: string; collectedAt: Date; ok: boolean; motivo: string | null; reach: number | null; saved: number | null; shares: number | null; likes: number | null; comments: number | null; totalInteractions: number | null };
  const state = { pubs: [] as Pub[], insights: [] as Ins[], account: null as Record<string, unknown> | null };
  const insightsOf = (id: string) => state.insights.filter((i) => i.publicationId === id).sort((a, b) => b.collectedAt.getTime() - a.collectedAt.getTime());
  const prisma = {
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    instagramAccount: { findFirst: async () => state.account, findUnique: async () => state.account },
    publication: {
      findMany: async ({ where, take }: { where: { workspaceId?: string; publishedAt?: { gte?: Date } }; take?: number }) =>
        state.pubs
          .filter((p) => p.estado === 'publicada' && p.publishedAt && (!where.workspaceId || p.workspaceId === where.workspaceId) && (!where.publishedAt?.gte || p.publishedAt >= where.publishedAt.gte))
          .sort((a, b) => b.publishedAt!.getTime() - a.publishedAt!.getTime())
          .slice(0, take)
          .map((p) => ({ ...p, insights: insightsOf(p.id).slice(0, 1) }))
    },
    postInsight: {
      create: async ({ data }: { data: Omit<Ins, 'id'> }) => {
        state.insights.push({ id: `ins${state.insights.length + 1}`, ...data });
        return data;
      },
      findMany: async ({ where }: { where: { workspaceId: string; ok: boolean; publicationId: { in: string[] } } }) => {
        const seen = new Set<string>();
        return state.insights
          .filter((i) => i.workspaceId === where.workspaceId && i.ok === where.ok && where.publicationId.in.includes(i.publicationId))
          .sort((a, b) => b.collectedAt.getTime() - a.collectedAt.getTime())
          .filter((i) => !seen.has(i.publicationId) && !!seen.add(i.publicationId));
      }
    }
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
// connection() só vale dentro de um pedido real do Next
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { GET } from '@/app/api/insights/route';
import { POST } from '@/app/api/insights/atualizar/route';
import { encryptToken } from '@/lib/publishing/token-vault';

const HOUR = 3600 * 1000;
const ago = (ms: number) => new Date(Date.now() - ms);
const pub = (over: Record<string, unknown> = {}) => ({
  id: `pub${h.state.pubs.length + 1}`,
  workspaceId: 'workspace-teste',
  estado: 'publicada',
  date: '2026-12-18',
  slot: 1,
  igUserId: '17841400000000001',
  mediaId: 'media-secreta-1',
  legenda: 'Legenda do post',
  publishedAt: ago(5 * HOUR),
  ...over
});
const metaBody = (reach: number) => ({
  data: ['reach', 'saved', 'shares', 'likes', 'comments', 'total_interactions'].map((name) => ({ name, period: 'lifetime', values: [{ value: name === 'reach' ? reach : 1 }] }))
});
const getJson = async () => (await GET()).json();
const press = async () => JSON.parse(await (await POST()).text());

beforeEach(() => {
  h.state.pubs = [];
  h.state.insights = [];
  h.state.account = {
    workspaceId: 'workspace-teste',
    igUserId: '17841400000000001',
    username: 'conta',
    tokenCifrado: encryptToken(TOKEN, KEY),
    estado: 'conectada',
    motivo: null,
    createdAt: new Date()
  };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('GET /api/insights (E03-REQ-09)', () => {
  it('sem posts publicados: lista vazia', async () => {
    expect(await getJson()).toEqual({ posts: [] });
  });

  it('lista só os posts da empresa do pedido, mais recentes primeiro, e mostra o que foi coletado', async () => {
    h.state.pubs.push(pub({ id: 'a', publishedAt: ago(30 * HOUR), date: '2026-12-17' }), pub({ id: 'b' }), pub({ id: 'fora', workspaceId: 'outra-empresa' }));
    h.state.insights.push({
      id: 'i1', workspaceId: 'workspace-teste', publicationId: 'a', collectedAt: ago(2 * HOUR), ok: true, motivo: null,
      reach: 250, saved: 7, shares: 0, likes: 40, comments: 3, totalInteractions: 50
    });
    const body = await getJson();
    expect(body.posts.map((p: { publicationId: string }) => p.publicationId)).toEqual(['b', 'a']);
    const [sem, com] = body.posts;
    expect(sem).toMatchObject({ ultima: null, tentativa: null });
    expect(com.ultima.valores).toEqual({ reach: 250, saved: 7, shares: 0, likes: 40, comments: 3, total_interactions: 50 });
    expect(com.ultima.valores.shares).toBe(0);
  });

  it('INV-4: a falha mais recente aparece ao lado dos últimos números bons', async () => {
    h.state.pubs.push(pub({ id: 'a' }));
    const base = { workspaceId: 'workspace-teste', publicationId: 'a', shares: null, likes: null, comments: null, totalInteractions: null, saved: null };
    h.state.insights.push(
      { id: 'i1', collectedAt: ago(8 * HOUR), ok: true, motivo: null, reach: 99, ...base },
      { id: 'i2', collectedAt: ago(1 * HOUR), ok: false, motivo: 'O token foi recusado pela Meta. (código 190)', reach: null, ...base }
    );
    const [item] = (await getJson()).posts;
    expect(item.ultima.valores.reach).toBe(99);
    expect(item.tentativa).toMatchObject({ ok: false, motivo: expect.stringContaining('código 190') });
  });

  it('INV-2: a resposta não leva token nem ID da mídia', async () => {
    h.state.pubs.push(pub());
    const text = JSON.stringify(await getJson());
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain('media-secreta-1');
    expect(text).not.toContain('jpeg');
  });
});

describe('POST /api/insights/atualizar (E03-REQ-11)', () => {
  it('coleta agora os posts da empresa, grava a linha e responde só com contagens', async () => {
    h.state.pubs.push(pub({ id: 'a' }), pub({ id: 'fora', workspaceId: 'outra-empresa' }));
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(metaBody(321)), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const out = await press();
    expect(out).toEqual({ ok: true, coletadas: 1, falhas: 0, puladas: 0, adiadas: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(h.state.insights).toHaveLength(1);
    expect(h.state.insights[0]).toMatchObject({ workspaceId: 'workspace-teste', publicationId: 'a', ok: true, reach: 321 });
    expect(JSON.stringify(out)).not.toContain(TOKEN);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toContain('/media-secreta-1/insights');
  });

  it('ignora a cadência de 6 horas: um post tentado há 2 horas é coletado', async () => {
    h.state.pubs.push(pub({ id: 'a' }));
    h.state.insights.push({
      id: 'i1', workspaceId: 'workspace-teste', publicationId: 'a', collectedAt: ago(2 * HOUR), ok: true, motivo: null,
      reach: 1, saved: 1, shares: 1, likes: 1, comments: 1, totalInteractions: 1
    });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(metaBody(500)), { status: 200 })));
    expect(await press()).toMatchObject({ coletadas: 1 });
    expect(h.state.insights).toHaveLength(2);
    expect((await getJson()).posts[0].ultima.valores.reach).toBe(500);
  });

  it('dois cliques seguidos: o segundo pula o post e a Meta não é chamada em dobro', async () => {
    h.state.pubs.push(pub({ id: 'a' }));
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(metaBody(10)), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await press()).toMatchObject({ coletadas: 1, puladas: 0 });
    expect(await press()).toMatchObject({ coletadas: 0, puladas: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(h.state.insights).toHaveLength(1);
  });

  it('INV-4: a Meta recusa, o resumo conta a falha e a lista mostra o motivo sem números', async () => {
    h.state.pubs.push(pub({ id: 'a' }));
    const body = { error: { message: `Sem permissão ${TOKEN}`, code: 10 } };
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status: 400 })));
    expect(await press()).toMatchObject({ coletadas: 0, falhas: 1 });
    const [item] = (await getJson()).posts;
    expect(item.ultima).toBeNull();
    expect(item.tentativa).toMatchObject({ ok: false });
    expect(item.tentativa.motivo).toContain('código 10');
    expect(JSON.stringify(item)).not.toContain(TOKEN);
  });

  it('sem conta conectada: falha com o motivo, sem chamar a Meta', async () => {
    h.state.pubs.push(pub({ id: 'a' }));
    h.state.account = null;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await press()).toMatchObject({ falhas: 1 });
    expect(h.state.insights[0].motivo).toContain('Conecte o Instagram');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sem posts publicados: contagens zeradas', async () => {
    expect(await press()).toEqual({ ok: true, coletadas: 0, falhas: 0, puladas: 0, adiadas: 0 });
  });
});
