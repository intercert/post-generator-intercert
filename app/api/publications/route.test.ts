// Teste da rota /api/publications com o banco (Prisma) e a Meta simulados e o sharp de verdade (só converte uma
// imagem pequena na memória). Nada é publicado: o fetch é simulado. Sem rede, sem banco e sem chave de verdade.
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const TOKEN = 'EAAa-token-de-teste-' + 'r'.repeat(40);

const h = vi.hoisted(() => {
  process.env.TOKEN_ENCRYPTION_KEY = Buffer.alloc(32, 4).toString('base64');
  process.env.PUBLIC_BASE_URL = 'https://painel.exemplo.com.br';
  const state = {
    token: '',
    post: null as null | { formatId: string; legenda: string; image: Buffer },
    pubs: [] as Array<Record<string, unknown>>,
    calendar: [] as Array<Record<string, unknown>>
  };
  const viewOf = (p: Record<string, unknown>) => ({ id: p.id, estado: p.estado, motivo: p.motivo ?? null, mediaId: p.mediaId ?? null, approvedAt: p.approvedAt, agendadaPara: p.agendadaPara ?? null, publishedAt: p.publishedAt ?? null });
  const prisma = {
    workspace: { upsert: async () => ({ id: 'workspace-teste' }) },
    instagramAccount: {
      findFirst: async () => ({
        igUserId: '17841400000000001',
        username: 'intercertsolucoes',
        tokenCifrado: state.token,
        estado: 'conectada',
        motivo: null,
        createdAt: new Date('2026-12-14T12:00:00Z')
      })
    },
    post: { findUnique: async () => state.post },
    publication: {
      count: async ({ where }: { where: { estado: { in: string[] }; id?: { not: string } } }) =>
        state.pubs.filter((p) => where.estado.in.includes(p.estado as string) && p.id !== where.id?.not).length,
      create: async ({ data }: { data: Record<string, unknown> }) => {
        const row = { id: `pub${state.pubs.length + 1}`, ...data };
        state.pubs.push(row);
        return { id: row.id };
      },
      updateMany: async ({ where, data }: { where: { id: string; estado: string }; data: Record<string, unknown> }) => {
        const row = state.pubs.find((p) => p.id === where.id && p.estado === where.estado);
        if (row) Object.assign(row, data);
        return { count: row ? 1 : 0 };
      },
      update: async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const row = state.pubs.find((p) => p.id === where.id)!;
        Object.assign(row, data);
        return viewOf(row);
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => viewOf(state.pubs.find((p) => p.id === where.id)!),
      findFirst: async ({ where }: { where: { estado?: { in: string[] }; id?: { not: string } } }) => {
        // Com "estado in": a checagem de duplicada; sem ele: a última publicação do dia
        if (where.estado) return state.pubs.find((p) => where.estado!.in.includes(p.estado as string) && p.id !== where.id?.not) ?? null;
        const row = state.pubs[state.pubs.length - 1];
        return row ? viewOf(row) : null;
      }
    },
    calendarEntry: {
      updateMany: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        state.calendar.push({ where, data });
        return { count: 1 };
      }
    },
    $transaction: async (ops: Array<Promise<unknown>>) => Promise.all(ops)
  };
  return { state, prisma };
});

vi.mock('@/lib/prisma', () => ({ getPrisma: () => h.prisma }));
vi.mock('next/server', async (importOriginal) => ({ ...(await importOriginal<typeof import('next/server')>()), connection: async () => {} }));

import { DELETE } from '@/app/api/publications/[id]/route';
import { GET, POST } from '@/app/api/publications/route';
import { encryptToken } from '@/lib/publishing/token-vault';

const post = (body: unknown) =>
  POST(new Request('http://localhost/api/publications', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));

/** O corpo vem com espaços de keep-alive antes do JSON. */
const readJson = async (res: Response) => JSON.parse(await res.text()) as { error?: string; publication?: unknown };

function metaFetch(opts: { usado?: number; publishError?: boolean } = {}) {
  return vi.fn(async (input: URL | string, init?: RequestInit) => {
    void init;
    const url = new URL(String(input));
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
    if (url.pathname.endsWith('/content_publishing_limit')) return json(200, { data: [{ quota_usage: opts.usado ?? 1, config: { quota_total: 100 } }] });
    if (url.pathname.endsWith('/media_publish')) {
      return opts.publishError ? json(400, { error: { message: 'Falha ao publicar', code: 4 } }) : json(200, { id: 'media-9' });
    }
    if (url.pathname.endsWith('/media')) return json(200, { id: 'cont-1' });
    return json(200, { status_code: 'FINISHED' });
  });
}

beforeEach(async () => {
  h.state.token = encryptToken(TOKEN, Buffer.alloc(32, 4));
  h.state.pubs.length = 0;
  h.state.calendar.length = 0;
  const png = await sharp({ create: { width: 20, height: 20, channels: 4, background: { r: 10, g: 20, b: 30, alpha: 1 } } }).png().toBuffer();
  h.state.post = { formatId: 'instagram-feed-quadrado', legenda: 'Legenda de teste', image: png };
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.unstubAllGlobals());

describe('/api/publications', () => {
  it('E02-REQ-01/03/06: aprova e publica; a resposta é a publicação, sem token, JPEG nem endereço', async () => {
    const fetchMock = metaFetch();
    vi.stubGlobal('fetch', fetchMock);
    const res = await post({ date: '2026-12-20', slot: 1 });
    const text = await res.text();
    expect(res.status).toBe(200);
    const body = JSON.parse(text);
    expect(body.publication).toMatchObject({ estado: 'publicada', mediaId: 'media-9' });
    expect(text).not.toContain(TOKEN);
    expect(text).not.toContain('/api/public/media');
    expect(text).not.toContain('jpeg');

    expect(h.state.pubs).toHaveLength(1);
    expect(h.state.pubs[0].estado).toBe('publicada');
    expect(h.state.pubs[0].jpeg).toBeInstanceOf(Uint8Array);
    expect(h.state.calendar).toEqual([{ where: { workspaceId: 'workspace-teste', date: '2026-12-20', slot: 1 }, data: { status: 'postado' } }]);

    // O contêiner recebe o endereço público assinado do JPEG, e o token vai no corpo, nunca na URL
    const create = fetchMock.mock.calls.map((c) => [new URL(String(c[0])), c[1]] as const).find(([u]) => u.pathname.endsWith('/media'))!;
    expect((create[1]!.body as URLSearchParams).get('image_url')).toMatch(/^https:\/\/painel\.exemplo\.com\.br\/api\/public\/media\/pub1\/\d+-[0-9a-f]{64}$/);
    expect(String(create[0])).not.toContain(TOKEN);
  });

  it('E02-REQ-07: a Meta recusa publicar, o erro vai no corpo com o motivo e o calendário não muda', async () => {
    vi.stubGlobal('fetch', metaFetch({ publishError: true }));
    const res = await post({ date: '2026-12-20', slot: 1 });
    const text = await res.text();
    expect(res.status).toBe(200);
    expect(JSON.parse(text).error).toContain('código 4');
    expect(text).not.toContain(TOKEN);
    expect(h.state.pubs[0]).toMatchObject({ estado: 'falhou' });
    expect(h.state.pubs[0].motivo).toContain('código 4');
    expect(h.state.calendar).toHaveLength(0);

    // A última publicação do dia mostra o motivo
    const last = await (await GET(new Request('http://localhost/api/publications?date=2026-12-20&slot=1'))).json();
    expect(last.publication).toMatchObject({ estado: 'falhou' });
  });

  it('E02-REQ-08: com uma publicação já feita, a segunda é recusada sem chamar a Meta', async () => {
    vi.stubGlobal('fetch', metaFetch());
    // A resposta começa na hora (keep-alive): é preciso ler o corpo para o trabalho terminar
    await (await post({ date: '2026-12-20', slot: 1 })).text();
    const fetchMock = metaFetch();
    vi.stubGlobal('fetch', fetchMock);
    const body = await readJson(await post({ date: '2026-12-20', slot: 1 }));
    expect(body.error).toContain('já foi publicado');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(h.state.pubs).toHaveLength(1);
  });

  it('E02-REQ-09: limite diário esgotado', async () => {
    vi.stubGlobal('fetch', metaFetch({ usado: 100 }));
    const body = await readJson(await post({ date: '2026-12-20', slot: 1 }));
    expect(body.error).toContain('limite diário');
    expect(h.state.pubs).toHaveLength(0);
  });

  it('corpo inválido: data errada e posição errada', async () => {
    expect((await readJson(await post({ date: 'ontem', slot: 1 }))).error).toContain('Data inválida');
    expect((await readJson(await post({ date: '2026-12-20', slot: 9 }))).error).toContain('Posição inválida');
  });

  it('GET sem publicação devolve null', async () => {
    const res = await GET(new Request('http://localhost/api/publications?date=2026-12-20&slot=1'));
    expect(await res.json()).toEqual({ publication: null });
  });

  describe('agendar e cancelar (2.2)', () => {
    const later = () => new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

    it('E02-REQ-12: com agendarPara só agenda: nada é publicado nem chamado na Meta', async () => {
      const fetchMock = metaFetch();
      vi.stubGlobal('fetch', fetchMock);
      const text = await (await post({ date: '2026-12-20', slot: 1, agendarPara: later() })).text();
      const body = JSON.parse(text);
      expect(body.publication).toMatchObject({ estado: 'agendada' });
      expect(body.publication.agendadaPara).toBeTruthy();
      expect(text).not.toContain(TOKEN);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(h.state.pubs[0]).toMatchObject({ estado: 'agendada' });
      expect(h.state.pubs[0].jpeg).toBeInstanceOf(Uint8Array);
      // Agendar só marca o dia como agendado, nunca como postado
      expect(h.state.calendar).toMatchObject([{ data: { status: 'agendado' } }]);
    });

    it('horário ruim: o erro vai no corpo e nada é gravado', async () => {
      vi.stubGlobal('fetch', metaFetch());
      expect((await readJson(await post({ date: '2026-12-20', slot: 1, agendarPara: 'amanhã' }))).error).toContain('data e a hora');
      expect((await readJson(await post({ date: '2026-12-20', slot: 1, agendarPara: new Date().toISOString() }))).error).toContain('5 minutos');
      expect(h.state.pubs).toHaveLength(0);
    });

    it('com um agendamento ativo, publicar agora é recusado, e cancelar libera', async () => {
      vi.stubGlobal('fetch', metaFetch());
      const agendada = JSON.parse(await (await post({ date: '2026-12-20', slot: 1, agendarPara: later() })).text()).publication;

      const bloqueado = await readJson(await post({ date: '2026-12-20', slot: 1 }));
      expect(bloqueado.error).toContain('já está agendado');

      const cancelada = await DELETE(new Request(`http://localhost/api/publications/${agendada.id}`, { method: 'DELETE' }), { params: Promise.resolve({ id: agendada.id }) });
      expect((await cancelada.json()).publication).toMatchObject({ estado: 'aprovada', agendadaPara: null });

      const publicada = await readJson(await post({ date: '2026-12-20', slot: 1 }));
      expect(publicada.publication).toMatchObject({ estado: 'publicada' });
    });

    it('cancelar o que não está agendado: 409', async () => {
      const res = await DELETE(new Request('http://localhost/api/publications/nao-existe', { method: 'DELETE' }), { params: Promise.resolve({ id: 'nao-existe' }) });
      expect(res.status).toBe(409);
    });
  });
});
