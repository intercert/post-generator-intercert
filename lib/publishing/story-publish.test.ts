// Publicar story: o que vai à Meta, o que fica gravado e a garantia de que um story agendado nunca sai no feed.
import { describe, expect, it, vi } from 'vitest';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { metaProvider } from '@/lib/publishing/instagram-meta';
import { prismaInsightRepo } from '@/lib/publishing/insight-repo';
import { KIND_CHANGED_NOTE, approveAndPublish, type DayPost, type DuePublication, type PublicationRepo } from '@/lib/publishing/publish';
import { runScheduledJob, schedulePost } from '@/lib/publishing/schedule';
import { encryptToken } from '@/lib/publishing/token-vault';
import type { PublishingProvider } from '@/lib/publishing/types';

const prisma = vi.hoisted(() => ({
  publication: { findMany: vi.fn(async (args: { where: Record<string, unknown> }) => (args ? [] : [])) },
  postInsight: { findMany: vi.fn(async () => []) }
}));
vi.mock('@/lib/prisma', () => ({ getPrisma: () => prisma }));

const KEY = Buffer.alloc(32, 8);
const ENV = { TOKEN_ENCRYPTION_KEY: KEY.toString('base64'), PUBLIC_BASE_URL: 'https://painel.exemplo.com.br' };
const NOW = new Date('2026-12-28T12:00:00Z');
const DATE = '2026-12-30';
const TOKEN = 'EAAa-token-de-teste-' + 'p'.repeat(40);
const account: StoredAccount = { igUserId: 'ig-1', username: 'intercert', tokenCifrado: encryptToken(TOKEN, KEY), estado: 'conectada', motivo: null, createdAt: NOW };
const accounts: AccountRepo = { find: async () => account, replace: vi.fn(), remove: vi.fn(), markState: vi.fn(async () => true) };

const STORY: DayPost = { formatId: 'instagram-story', legenda: 'x'.repeat(3000), image: new Uint8Array([1, 2, 3]), imageProvider: 'gemini' };
const FEED: DayPost = { ...STORY, formatId: 'instagram-feed-quadrado', legenda: 'Legenda' };

type Created = Parameters<PublicationRepo['create']>[1];

/** Uma publicação em memória; o post do dia pode ser trocado no meio do teste. */
function setup(initial: DayPost) {
  const state = { post: initial, created: null as Created | null, estado: '', motivo: '' };
  const view = () => ({ id: 'p1', estado: state.estado as 'agendada', motivo: state.motivo || null, mediaId: null, approvedAt: NOW.toISOString(), agendadaPara: null, publishedAt: null });
  const repo: PublicationRepo = {
    postOfDay: async () => state.post,
    blocking: async () => null,
    create: async (_w, data) => {
      state.created = data;
      state.estado = data.agendadaPara ? 'agendada' : 'aprovada';
      return { id: 'p1' };
    },
    claim: async () => ((state.estado = 'publicando'), true),
    saveCreationId: async () => undefined,
    markPublished: async () => ((state.estado = 'publicada'), view()),
    markFailed: async (_id, motivo) => ((state.estado = 'falhou'), (state.motivo = motivo), view()),
    latestOfDay: async () => view(),
    jpegOf: async () => null,
    due: async (): Promise<DuePublication[]> =>
      state.estado === 'agendada' && state.created
        ? [{ id: 'p1', workspaceId: 'w1', date: DATE, slot: 1, igUserId: 'ig-1', legenda: state.created.legenda, story: state.created.story, agendadaPara: state.created.agendadaPara!, creationId: null }]
        : [],
    stuck: async () => [],
    cancelScheduled: async () => null
  };
  const criarConteiner = vi.fn<PublishingProvider['criarConteiner']>(async () => ({ creationId: 'c1' }));
  const provider: PublishingProvider = {
    verificarConta: vi.fn(),
    lerInsights: vi.fn(),
    lerLimite: async () => ({ usado: 0, total: 100 }),
    criarConteiner,
    statusConteiner: async () => ({ status: 'FINISHED' }),
    publicarConteiner: async () => ({ mediaId: 'm1' })
  };
  const base = { repo, accounts, workspaceId: 'w1', date: DATE, slot: 1, env: ENV, toJpeg: async () => new Uint8Array([9]) };
  const schedule = (story?: boolean) => schedulePost({ ...base, story, agendarPara: '2026-12-29T12:00:00Z', now: () => NOW });
  const job = () => runScheduledJob({ repo, accounts, provider, env: ENV, now: () => new Date('2026-12-29T12:01:00Z') });
  return { state, base, provider, criarConteiner, schedule, job };
}

describe('publicar story', () => {
  it('manda media_type=STORIES e nenhuma legenda à Meta', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: 'c1' })));
    await metaProvider(fetchImpl as unknown as typeof fetch).criarConteiner(TOKEN, 'ig-1', { imageUrl: 'https://x/y', legenda: 'não vai', story: true });
    const body = (fetchImpl.mock.calls[0] as unknown as [URL, RequestInit])[1].body as URLSearchParams;
    expect(body.get('media_type')).toBe('STORIES');
    expect(body.has('caption')).toBe(false);
  });

  it('o feed continua sem media_type', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ id: 'c1' })));
    await metaProvider(fetchImpl as unknown as typeof fetch).criarConteiner(TOKEN, 'ig-1', { imageUrl: 'https://x/y', legenda: 'vai', story: false });
    const body = (fetchImpl.mock.calls[0] as unknown as [URL, RequestInit])[1].body as URLSearchParams;
    expect(body.has('media_type')).toBe(false);
  });

  it('conta sem permissão de story: diz que precisa ser Comercial', async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ error: { code: 10, message: 'The user is not an Instagram Business' } }), { status: 400 }));
    await expect(metaProvider(fetchImpl as unknown as typeof fetch).criarConteiner(TOKEN, 'ig-1', { imageUrl: 'https://x/y', legenda: '', story: true })).rejects.toThrow('Comercial');
  });

  it('publicar agora: story grava story, sem legenda (e o limite de legenda não vale)', async () => {
    const t = setup(STORY);
    await approveAndPublish({ ...t.base, provider: t.provider, story: true, now: () => NOW });
    expect(t.state.created).toMatchObject({ story: true, legenda: '' });
    expect(t.criarConteiner.mock.calls[0][2]).toMatchObject({ story: true });
  });

  it('o job publica o story agendado como story', async () => {
    const t = setup(STORY);
    await t.schedule();
    expect(t.state.created).toMatchObject({ story: true });
    expect(await t.job()).toMatchObject({ publicadas: 1 });
    expect(t.criarConteiner.mock.calls[0][2]).toMatchObject({ story: true });
  });

  it('post do dia trocado depois de agendar: nada vai à Meta, nem story no feed nem feed nos stories', async () => {
    for (const [first, then] of [[STORY, FEED], [FEED, STORY]]) {
      const t = setup(first);
      await t.schedule();
      t.state.post = then;
      expect(await t.job()).toMatchObject({ publicadas: 0, falhas: 1 });
      expect(t.state.motivo).toBe(KIND_CHANGED_NOTE);
      expect(t.criarConteiner).not.toHaveBeenCalled();
    }
  });

  it('aprovação de story com o post já trocado por feed (e o contrário) não grava nada', async () => {
    for (const [post, story] of [[FEED, true], [STORY, false]] as const) {
      const t = setup(post);
      await expect(t.schedule(story)).rejects.toThrow(KIND_CHANGED_NOTE);
      await expect(approveAndPublish({ ...t.base, provider: t.provider, story, now: () => NOW })).rejects.toThrow(KIND_CHANGED_NOTE);
      expect(t.state.created).toBeNull();
      expect(t.criarConteiner).not.toHaveBeenCalled();
    }
  });
});

describe('insights do feed', () => {
  it('não pega publicações de story, nem na coleta nem na lista', async () => {
    const repo = prismaInsightRepo();
    await repo.candidates(NOW, 10);
    await repo.list('w1', 10);
    expect(prisma.publication.findMany.mock.calls.map(([args]) => args.where.story)).toEqual([false, false]);
  });
});
