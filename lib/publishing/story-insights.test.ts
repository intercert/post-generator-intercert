import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import type { ListedStoryMedia, StoriesProvider, StoryInsightsResult } from '@/lib/publishing/instagram-stories';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { emptyStoryValues, FEW_VIEWERS_MOTIVO, type StoryValues } from '@/lib/publishing/stories-view';
import {
  COLLECT_INTERVAL_MS,
  MANUAL_MIN_GAP_MS,
  STORY_LIFETIME_MS,
  TOLERANCE_MS,
  isDue,
  listStories,
  runStoriesJob,
  type ListedStoryRow,
  type NewStory,
  type NewStoryInsight,
  type StoredStory,
  type StoryListRepo,
  type StoryRepo
} from '@/lib/publishing/story-insights';
import { encryptToken } from '@/lib/publishing/token-vault';

const KEY = Buffer.alloc(32, 7);
const ENV = { TOKEN_ENCRYPTION_KEY: KEY.toString('base64') };
const NOW = new Date('2026-12-20T12:00:00Z');
const HOUR = 3600 * 1000;
const TOKEN_1 = 'EAAa-token-empresa-1-' + 'a'.repeat(40);
const TOKEN_2 = 'EAAa-token-empresa-2-' + 'b'.repeat(40);

const NUMBERS: StoryValues = { ...emptyStoryValues(), reach: 120, views: 150, replies: 3, shares: 2, follows: 1, profileVisits: 7, totalInteractions: 13, tapsForward: 19, tapsBack: 4, exits: 1, nextStory: 1 };

const listed = (id: string, hoursAgo: number): ListedStoryMedia => ({
  mediaId: id,
  tipo: 'imagem',
  permalink: `https://instagram.com/stories/x/${id}`,
  miniatura: `https://cdn/${id}.jpg`,
  legenda: null,
  publicadoEm: new Date(NOW.getTime() - hoursAgo * HOUR)
});

/** Repositório em memória: guarda os stories por (empresa, mediaId) e as coletas como linhas novas. */
function memory(options: { workspaces?: string[]; lastAttempt?: Record<string, Date> } = {}) {
  const stories = new Map<string, NewStory & { id: string; expirado: boolean; firstSeen: Date }>();
  const rows: NewStoryInsight[] = [];
  const repo: StoryRepo = {
    workspaces: async () => options.workspaces ?? ['w1'],
    saveStory: async (s) => {
      const key = `${s.workspaceId}/${s.mediaId}`;
      const old = stories.get(key);
      const saved = { ...s, id: old?.id ?? `id-${s.mediaId}`, expirado: false, firstSeen: old?.firstSeen ?? s.seenAt };
      stories.set(key, saved);
      const own = rows.filter((r) => r.storyId === saved.id).map((r) => r.collectedAt);
      const last = own.length ? new Date(Math.max(...own.map((d) => d.getTime()))) : (options.lastAttempt?.[s.mediaId] ?? null);
      return { id: saved.id, mediaId: s.mediaId, expiraEm: s.expiraEm, lastAttemptAt: last } satisfies StoredStory;
    },
    markExpired: async (workspaceId, active) => {
      let n = 0;
      for (const [key, s] of stories) {
        if (s.workspaceId === workspaceId && !s.expirado && !active.includes(s.mediaId)) {
          s.expirado = true;
          stories.set(key, s);
          n++;
        }
      }
      return n;
    },
    record: async (insight) => {
      rows.push(insight);
    }
  };
  return { repo, rows, stories };
}

const account = (igUserId: string, token: string, over: Partial<StoredAccount> = {}): StoredAccount => ({
  igUserId,
  username: 'conta',
  tokenCifrado: encryptToken(token, KEY),
  estado: 'conectada',
  motivo: null,
  createdAt: NOW,
  ...over
});
const accountsFor = (map: Record<string, StoredAccount | null>) => ({
  find: vi.fn(async (w: string) => map[w] ?? null),
  replace: vi.fn(),
  remove: vi.fn(),
  markState: vi.fn(async () => true)
}) satisfies AccountRepo;
const OK = { w1: account('ig-1', TOKEN_1) };

const provider = (stories: ListedStoryMedia[] | ((token: string) => ListedStoryMedia[]), read?: StoriesProvider['lerInsightsStory']) => ({
  listarStories: vi.fn(async (token: string) => (typeof stories === 'function' ? stories(token) : stories)),
  lerInsightsStory: vi.fn(read ?? (async (): Promise<StoryInsightsResult> => ({ tipo: 'numeros', valores: NUMBERS })))
});
const now = () => NOW;
const run = (m: ReturnType<typeof memory>, p: StoriesProvider, accounts: AccountRepo = accountsFor(OK), extra: { force?: boolean; max?: number; workspaceId?: string } = {}) =>
  runStoriesJob({ repo: m.repo, accounts, provider: p, env: ENV, now, ...extra });

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('cadência (a cada 3 horas)', () => {
  const at = (lastAgoMs: number | null) => ({ expiraEm: new Date(NOW.getTime() + 5 * HOUR), lastAttemptAt: lastAgoMs === null ? null : new Date(NOW.getTime() - lastAgoMs) });

  it('nunca coletado: está na hora', () => {
    expect(isDue(at(null), NOW)).toBe(true);
  });

  it('coleta de 3 em 3 horas, com tolerância para o atraso do agendador', () => {
    expect(isDue(at(COLLECT_INTERVAL_MS), NOW)).toBe(true);
    expect(isDue(at(COLLECT_INTERVAL_MS - TOLERANCE_MS), NOW)).toBe(true);
    expect(isDue(at(COLLECT_INTERVAL_MS - TOLERANCE_MS - 1000), NOW)).toBe(false);
    expect(isDue(at(1 * HOUR), NOW)).toBe(false);
  });

  it('pelo botão ignora as 3 horas, mas pula quem foi tentado há menos de 1 minuto', () => {
    expect(isDue(at(MANUAL_MIN_GAP_MS - 1000), NOW, true)).toBe(false);
    expect(isDue(at(MANUAL_MIN_GAP_MS), NOW, true)).toBe(true);
    expect(isDue(at(1 * HOUR), NOW, true)).toBe(true);
  });
});

describe('job de stories', () => {
  it('E10-REQ-09: lista os ativos, grava cada um com +24 h e coleta os números da empresa', async () => {
    const m = memory();
    const p = provider([listed('a', 2), listed('b', 10)]);
    const summary = await run(m, p);
    expect(summary).toMatchObject({ listados: 2, coletadas: 2, falhas: 0, poucosEspectadores: 0, puladas: 0, expirados: 0, contasComProblema: 0 });
    expect(p.listarStories).toHaveBeenCalledWith(TOKEN_1, 'ig-1');
    const a = m.stories.get('w1/a');
    expect(a?.igUserId).toBe('ig-1');
    expect(a!.expiraEm.getTime() - a!.publicadoEm.getTime()).toBe(STORY_LIFETIME_MS);
    expect(m.rows).toHaveLength(2);
    expect(m.rows[0]).toEqual({ workspaceId: 'w1', storyId: 'id-b', collectedAt: NOW, ok: true, motivo: null, valores: NUMBERS });
  });

  it('coleta primeiro o story que vence primeiro', async () => {
    const m = memory();
    await run(m, provider([listed('novo', 1), listed('velho', 20), listed('meio', 10)]));
    expect(m.rows.map((r) => r.storyId)).toEqual(['id-velho', 'id-meio', 'id-novo']);
  });

  it('a próxima rodada grava uma coleta nova e não muda a anterior', async () => {
    const m = memory();
    const p = provider([listed('a', 2)]);
    await run(m, p);
    const first = { ...m.rows[0] };
    // 3 horas depois
    const later = () => new Date(NOW.getTime() + 3 * HOUR);
    await runStoriesJob({ repo: m.repo, accounts: accountsFor(OK), provider: p, env: ENV, now: later });
    expect(m.rows).toHaveLength(2);
    expect(m.rows[0]).toEqual(first);
    expect(m.rows[1].collectedAt).toEqual(later());
  });

  it('cadência: na mesma hora o story é pulado, sem chamar a Meta de novo', async () => {
    const m = memory();
    const p = provider([listed('a', 2)]);
    await run(m, p);
    const again = await run(m, p);
    expect(again).toMatchObject({ coletadas: 0, puladas: 1 });
    expect(p.lerInsightsStory).toHaveBeenCalledTimes(1);
  });

  it('botão: ignora a cadência e usa só a empresa do pedido', async () => {
    const m = memory({ workspaces: ['w1', 'w2'] });
    const p = provider([listed('a', 2)]);
    await run(m, p);
    const accounts = accountsFor({ ...OK, w2: account('ig-2', TOKEN_2) });
    const forced = await runStoriesJob({ repo: m.repo, accounts, provider: p, env: ENV, now: () => new Date(NOW.getTime() + 10 * 60 * 1000), force: true, workspaceId: 'w1' });
    expect(forced.coletadas).toBe(1);
    expect(accounts.find).toHaveBeenCalledTimes(1);
    expect(accounts.find).toHaveBeenCalledWith('w1');
  });

  it('o limite da rodada adia o resto (os que vencem primeiro entram)', async () => {
    const m = memory();
    const summary = await run(m, provider([listed('a', 1), listed('b', 20), listed('c', 10)]), accountsFor(OK), { max: 2 });
    expect(summary).toMatchObject({ coletadas: 2, adiadas: 1 });
    expect(m.rows.map((r) => r.storyId)).toEqual(['id-b', 'id-c']);
  });

  it('expiração: o story que sumiu da lista é marcado como expirado e não é coletado', async () => {
    const m = memory();
    await run(m, provider([listed('a', 22), listed('b', 3)]));
    const p2 = provider([listed('b', 3)]);
    const later = () => new Date(NOW.getTime() + 4 * HOUR);
    const summary = await runStoriesJob({ repo: m.repo, accounts: accountsFor(OK), provider: p2, env: ENV, now: later });
    expect(summary).toMatchObject({ listados: 1, expirados: 1 });
    expect(m.stories.get('w1/a')?.expirado).toBe(true);
    expect(m.stories.get('w1/b')?.expirado).toBe(false);
    expect(p2.lerInsightsStory).toHaveBeenCalledTimes(1);
    expect(m.rows.filter((r) => r.storyId === 'id-a')).toHaveLength(1);
  });

  it('lista vazia da Meta quer dizer "nenhum story ativo": expira os que estavam ativos', async () => {
    const m = memory();
    await run(m, provider([listed('a', 22)]));
    expect(await run(m, provider([]))).toMatchObject({ listados: 0, expirados: 1 });
  });

  it('E10-REQ-10: poucos espectadores vira o registro, e não conta como falha', async () => {
    const m = memory();
    const summary = await run(m, provider([listed('a', 2)], async () => ({ tipo: 'poucos-espectadores' })));
    expect(summary).toMatchObject({ coletadas: 0, falhas: 0, poucosEspectadores: 1 });
    expect(m.rows).toEqual([{ workspaceId: 'w1', storyId: 'id-a', collectedAt: NOW, ok: false, motivo: FEW_VIEWERS_MOTIVO, valores: null }]);
  });

  it('métrica faltando: grava o que veio, nulo no resto e o aviso', async () => {
    const m = memory();
    const partial = { ...NUMBERS, views: null, exits: null };
    const aviso = 'Parte dos números não veio da Meta: visualizações, saídas.';
    const summary = await run(m, provider([listed('a', 2)], async () => ({ tipo: 'numeros', valores: partial, aviso })));
    expect(summary.coletadas).toBe(1);
    expect(m.rows[0]).toMatchObject({ ok: true, motivo: aviso, valores: { reach: 120, views: null, exits: null } });
  });

  it('sem nenhum número: a coleta fica registrada como falha, nunca com zeros', async () => {
    const m = memory();
    const summary = await run(m, provider([listed('a', 2)], async () => ({ tipo: 'numeros', valores: emptyStoryValues() })));
    expect(summary).toMatchObject({ coletadas: 0, falhas: 1 });
    expect(m.rows[0]).toMatchObject({ ok: false, valores: null });
    expect(m.rows[0].motivo).toContain('não devolveu números');
  });

  it('um story com erro não impede os outros (INV-4)', async () => {
    const m = memory();
    let calls = 0;
    const p = provider([listed('a', 20), listed('b', 2)], async () => {
      if (++calls === 1) throw new ApiError('A Meta recusou o pedido. (código 100)', 400);
      return { tipo: 'numeros', valores: NUMBERS };
    });
    expect(await run(m, p)).toMatchObject({ coletadas: 1, falhas: 1 });
    expect(m.rows[0]).toMatchObject({ ok: false, motivo: expect.stringContaining('código 100') });
    expect(m.rows[1].ok).toBe(true);
  });

  it('erro inesperado vira "erro interno" sem vazar a mensagem', async () => {
    const m = memory();
    const p = provider([listed('a', 2)], async () => {
      throw new Error(`falha com ${TOKEN_1}`);
    });
    await run(m, p);
    expect(m.rows[0].motivo).toBe('Erro interno ao coletar os números do story.');
    expect(JSON.stringify(m.rows)).not.toContain(TOKEN_1);
  });
});

describe('token recusado (INV-6, E10-REQ-11)', () => {
  it('na coleta de um story: marca a conta, registra a falha e para os outros stories dela', async () => {
    const m = memory();
    const accounts = accountsFor(OK);
    const p = provider([listed('a', 20), listed('b', 10), listed('c', 2)], async () => {
      throw new MetaRefusal('O token foi recusado (código 190)', 190, 'Session has expired');
    });
    const summary = await run(m, p, accounts);
    expect(accounts.markState).toHaveBeenCalledWith('w1', OK.w1.tokenCifrado, 'vencida', expect.stringContaining('código 190'));
    expect(p.lerInsightsStory).toHaveBeenCalledTimes(1);
    expect(m.rows).toHaveLength(1);
    expect(summary).toMatchObject({ coletadas: 0, falhas: 1, contasComProblema: 1 });
  });

  it('na listagem: marca a conta e não coleta nada', async () => {
    const m = memory();
    const accounts = accountsFor(OK);
    const p = provider(() => {
      throw new MetaRefusal('O token foi recusado (código 190)', 190, 'The user has not authorized application');
    });
    const summary = await run(m, p, accounts);
    expect(accounts.markState).toHaveBeenCalledWith('w1', OK.w1.tokenCifrado, 'revogada', expect.any(String));
    expect(p.lerInsightsStory).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ coletadas: 0, contasComProblema: 1 });
  });

  it('outra recusa da Meta (código 100) não marca a conta', async () => {
    const accounts = accountsFor(OK);
    await run(memory(), provider([listed('a', 2)], async () => {
      throw new MetaRefusal('A Meta não encontrou essa conta (código 100)', 100, 'x');
    }), accounts);
    expect(accounts.markState).not.toHaveBeenCalled();
  });

  it('a conta de outra empresa segue sendo coletada com o próprio token', async () => {
    const m = memory({ workspaces: ['w1', 'w2'] });
    const accounts = accountsFor({ ...OK, w2: account('ig-2', TOKEN_2) });
    const p = provider(
      (token) => (token === TOKEN_1 ? [listed('a', 2)] : [listed('z', 2)]),
      async (token) => {
        if (token === TOKEN_1) throw new MetaRefusal('recusado (código 190)', 190, 'Session has expired');
        return { tipo: 'numeros', valores: NUMBERS };
      }
    );
    const summary = await run(m, p, accounts);
    expect(summary).toMatchObject({ coletadas: 1, falhas: 1, contasComProblema: 1 });
    expect(m.rows.map((r) => `${r.workspaceId}:${r.ok}`)).toEqual(['w1:false', 'w2:true']);
    expect(m.stories.get('w2/z')?.igUserId).toBe('ig-2');
  });

  it('conta vencida, revogada ou ausente: nem chama a Meta', async () => {
    for (const accounts of [accountsFor({ w1: account('ig-1', TOKEN_1, { estado: 'vencida' }) }), accountsFor({ w1: account('ig-1', TOKEN_1, { estado: 'revogada' }) }), accountsFor({})]) {
      const p = provider([listed('a', 2)]);
      const summary = await run(memory(), p, accounts);
      expect(p.listarStories).not.toHaveBeenCalled();
      expect(summary).toMatchObject({ listados: 0, coletadas: 0, contasComProblema: 1 });
    }
  });

  it('Meta fora do ar na listagem: a empresa fica para a próxima rodada e nada é expirado', async () => {
    const m = memory();
    await run(m, provider([listed('a', 2)]));
    const down = provider(() => {
      throw new ApiError('Não foi possível falar com a Meta agora.', 502);
    });
    expect(await run(m, down)).toMatchObject({ contasComProblema: 1, expirados: 0 });
    expect(m.stories.get('w1/a')?.expirado).toBe(false);
  });
});

describe('lista para a tela', () => {
  const row = (over: Partial<ListedStoryRow> = {}): ListedStoryRow => ({
    id: 'cuid1',
    tipo: 'imagem',
    permalink: 'https://instagram.com/stories/x/1',
    miniatura: 'https://cdn/1.jpg',
    legenda: null,
    publicadoEm: new Date('2026-12-15T10:00:00Z'),
    expiraEm: new Date('2026-12-16T10:00:00Z'),
    expirado: true,
    coletas: [],
    ...over
  });
  const repo = (rows: ListedStoryRow[]): StoryListRepo & { list: ReturnType<typeof vi.fn> } => ({ list: vi.fn(async () => rows) });

  it('pede os últimos 30 dias da empresa', async () => {
    const r = repo([]);
    await listStories(r, 'w1', NOW);
    expect(r.list).toHaveBeenCalledWith('w1', new Date(NOW.getTime() - 30 * 24 * HOUR), expect.any(Number));
  });

  it('E10-REQ-14: devolve a última coleta boa, a última tentativa e a série com a data de cada coleta', async () => {
    const t = (h: number) => new Date(NOW.getTime() - h * HOUR);
    const view = await listStories(
      repo([
        row({
          coletas: [
            { collectedAt: t(9), ok: true, motivo: null, valores: { ...NUMBERS, reach: 50 } },
            { collectedAt: t(6), ok: true, motivo: 'Parte dos números não veio da Meta: saídas.', valores: { ...NUMBERS, reach: 90 } },
            { collectedAt: t(3), ok: false, motivo: 'A Meta recusou o pedido.', valores: null }
          ]
        })
      ]),
      'w1',
      NOW
    );
    expect(view).toHaveLength(1);
    expect(view[0].ultima).toEqual({ collectedAt: t(6).toISOString(), valores: { ...NUMBERS, reach: 90 }, aviso: 'Parte dos números não veio da Meta: saídas.' });
    expect(view[0].tentativa).toEqual({ collectedAt: t(3).toISOString(), ok: false, motivo: 'A Meta recusou o pedido.' });
    expect(view[0].serie.map((s) => s.collectedAt)).toEqual([t(9), t(6), t(3)].map((d) => d.toISOString()));
    expect(view[0].serie[2].valores).toBeNull();
  });

  it('story sem coleta: sem última e sem tentativa; legenda longa é cortada', async () => {
    const [v] = await listStories(repo([row({ legenda: 'x'.repeat(300) })]), 'w1', NOW);
    expect(v.ultima).toBeNull();
    expect(v.tentativa).toBeNull();
    expect(v.legenda?.endsWith('…')).toBe(true);
    expect(v.legenda!.length).toBeLessThan(130);
  });

  it('INV-2: nada na resposta tem token, e o ID da mídia na Meta não aparece', async () => {
    const m = memory();
    const accounts = accountsFor(OK);
    const summary = await run(m, provider([listed('media-secreto-123', 2)]), accounts);
    const rows: ListedStoryRow[] = [...m.stories.values()].map((s) =>
      row({ id: 'cuid-interno-1', coletas: m.rows.filter((r) => r.storyId === s.id).map((r) => ({ collectedAt: r.collectedAt, ok: r.ok, motivo: r.motivo, valores: r.valores })) })
    );
    const body = JSON.stringify({ stories: await listStories(repo(rows), 'w1', NOW), summary });
    expect(body).not.toContain(TOKEN_1);
    expect(body).not.toContain(OK.w1.tokenCifrado);
    expect(body).not.toContain('media-secreto-123');
    expect(body).not.toMatch(/access_token|tokenCifrado/);
  });
});
