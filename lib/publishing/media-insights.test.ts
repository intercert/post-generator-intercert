// Núcleo da coleta das mídias com repositório, contas e Meta simulados: sem banco, sem rede e sem chave de API.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EARLY_INTERVAL_MS, LATE_INTERVAL_MS, MANUAL_MAX, MANUAL_MIN_GAP_MS, MAX_PER_RUN, TOLERANCE_MS, WINDOW_MS } from '@/lib/publishing/insights';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import {
  MEDIA_LIST_LIMIT,
  hasNoNumbers,
  isMediaDue,
  listMedia,
  runMediaJob,
  type ListedMediaRow,
  type MediaCandidate,
  type MediaRepo,
  type MediaUpsert,
  type NewMediaInsight
} from '@/lib/publishing/media-insights';
import { EMPTY_MEDIA_VALUES, type ListedMedia, type MediaProvider, type MediaValues } from '@/lib/publishing/media-types';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { encryptToken, type Env } from '@/lib/publishing/token-vault';
import { ApiError } from '@/lib/api-error';

const KEY = Buffer.alloc(32, 7);
const ENV = { TOKEN_ENCRYPTION_KEY: KEY.toString('base64') };
const NOW = new Date('2026-12-20T12:00:00Z');
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const TOKEN_1 = 'EAAa-token-midia-1-' + 'a'.repeat(40);
const TOKEN_2 = 'EAAa-token-midia-2-' + 'b'.repeat(40);
const NUMBERS: MediaValues = { ...EMPTY_MEDIA_VALUES, reach: 120, views: 300, likes: 40, comments: 5, saved: 7, shares: 3, totalInteractions: 55, profileVisits: 9, follows: 2 };

let seq = 0;
const listed = (over: Partial<ListedMedia> = {}): ListedMedia => ({
  mediaId: `meta${++seq}`,
  mediaType: 'IMAGE',
  tipo: 'FEED',
  permalink: `https://www.instagram.com/p/${seq}/`,
  thumbnailUrl: `https://cdn.example/${seq}.jpg`,
  legenda: `Legenda ${seq}`,
  publishedAt: new Date(NOW.getTime() - 2 * DAY),
  ...over
});

interface Stored extends MediaUpsert {
  id: string;
  workspaceId: string;
  igUserId: string;
  lastSeenAt: Date;
}

/** Repositório em memória: guarda mídias por (empresa, mediaId) como o banco e as coletas como linhas novas. */
function memory(opts: { publications?: Record<string, string>; stored?: Stored[]; attempts?: Record<string, Date> } = {}) {
  const media = new Map<string, Stored>((opts.stored ?? []).map((s) => [`${s.workspaceId}|${s.mediaId}`, s]));
  const rows: NewMediaInsight[] = [];
  const upserts: Array<{ workspaceId: string; igUserId: string; count: number }> = [];
  const repo: MediaRepo = {
    workspacesWithAccount: async () => ['w1', 'w2'],
    findPublications: async (workspaceId, ids) => new Map(ids.filter((id) => opts.publications?.[`${workspaceId}|${id}`]).map((id) => [id, opts.publications![`${workspaceId}|${id}`]])),
    upsertMany: async (workspaceId, igUserId, items, seenAt) => {
      upserts.push({ workspaceId, igUserId, count: items.length });
      for (const m of items) {
        const key = `${workspaceId}|${m.mediaId}`;
        const old = media.get(key);
        media.set(key, { ...m, id: old?.id ?? `row-${key}`, workspaceId, igUserId, lastSeenAt: seenAt, publicationId: m.publicationId ?? old?.publicationId ?? null });
      }
    },
    candidates: async (workspaceId, since, limit) =>
      [...media.values()]
        .filter((m) => m.workspaceId === workspaceId && m.publishedAt >= since)
        .slice(0, limit)
        .map<MediaCandidate>((m) => ({
          id: m.id,
          workspaceId,
          igUserId: m.igUserId,
          mediaId: m.mediaId,
          tipo: m.tipo,
          publishedAt: m.publishedAt,
          lastAttemptAt: [...rows].reverse().find((r) => r.mediaRowId === m.id)?.collectedAt ?? opts.attempts?.[m.id] ?? null
        })),
    record: async (insight) => {
      rows.push(insight);
    }
  };
  return { repo, rows, media, upserts };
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

const tokenRefusal = () => new MetaRefusal('O token foi recusado pela Meta: está inválido, vencido ou sem permissão. (código 190)', 190, 'Session has expired');

function provider(over: Partial<MediaProvider> & { midias?: ListedMedia[] } = {}) {
  const { midias = [], ...fns } = over;
  return {
    listarMidias: vi.fn(fns.listarMidias ?? (async () => ({ midias }))),
    lerInsightsMidia: vi.fn(fns.lerInsightsMidia ?? (async () => ({ valores: NUMBERS })))
  };
}
const now = () => NOW;
const run = (m: ReturnType<typeof memory>, p = provider(), accounts: AccountRepo = accountsFor(OK), extra: { env?: Env; workspaceId?: string; force?: boolean; max?: number } = {}) =>
  runMediaJob({ repo: m.repo, accounts, provider: p, env: ENV, now, ...extra });

beforeEach(() => {
  seq = 0;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('cadência (a mesma de insights.ts)', () => {
  const at = (ageMs: number, lastAgoMs: number | null): MediaCandidate => ({
    id: 'r1',
    workspaceId: 'w1',
    igUserId: 'ig-1',
    mediaId: 'm1',
    tipo: 'FEED',
    publishedAt: new Date(NOW.getTime() - ageMs),
    lastAttemptAt: lastAgoMs === null ? null : new Date(NOW.getTime() - lastAgoMs)
  });

  it('nunca tentada: está na hora', () => {
    expect(isMediaDue(at(HOUR, null), NOW)).toBe(true);
  });

  it('primeira semana: a cada 6 horas, com tolerância para o atraso do agendador', () => {
    expect(isMediaDue(at(3 * DAY, 7 * HOUR), NOW)).toBe(true);
    expect(isMediaDue(at(3 * DAY, EARLY_INTERVAL_MS - TOLERANCE_MS), NOW)).toBe(true);
    expect(isMediaDue(at(3 * DAY, EARLY_INTERVAL_MS - TOLERANCE_MS - 1000), NOW)).toBe(false);
    expect(isMediaDue(at(3 * DAY, 2 * HOUR), NOW)).toBe(false);
  });

  it('depois da primeira semana: a cada 24 horas; além de 30 dias: nunca', () => {
    expect(isMediaDue(at(10 * DAY, 20 * HOUR), NOW)).toBe(false);
    expect(isMediaDue(at(10 * DAY, LATE_INTERVAL_MS - TOLERANCE_MS), NOW)).toBe(true);
    expect(isMediaDue(at(WINDOW_MS + HOUR, null), NOW)).toBe(false);
    expect(isMediaDue(at(31 * DAY, 3 * DAY), NOW)).toBe(false);
  });

  it('pelo botão: ignora as 6 horas, mas pula quem foi tentada há menos de 1 minuto', () => {
    expect(isMediaDue(at(3 * DAY, 2 * HOUR), NOW, true)).toBe(true);
    expect(isMediaDue(at(3 * DAY, MANUAL_MIN_GAP_MS - 1000), NOW, true)).toBe(false);
  });
});

describe('rodada: lista, grava e vincula (E10-REQ-01, E10-REQ-02)', () => {
  it('lista a conta, grava cada mídia com a conta que a publicou e liga a publicação do painel pelo ID da Meta', async () => {
    const fromPanel = listed({ mediaId: 'meta-painel' });
    const outside = listed({ mediaId: 'meta-celular', tipo: 'REELS', mediaType: 'VIDEO' });
    const m = memory({ publications: { 'w1|meta-painel': 'pub-1' } });
    const summary = await run(m, provider({ midias: [fromPanel, outside] }));
    expect(summary).toMatchObject({ contas: 1, listadas: 2, listagemFalhou: 0, coletadas: 2, falhas: 0 });
    expect(m.media.get('w1|meta-painel')).toMatchObject({ publicationId: 'pub-1', igUserId: 'ig-1', lastSeenAt: NOW, thumbnailUrl: fromPanel.thumbnailUrl });
    expect(m.media.get('w1|meta-celular')).toMatchObject({ publicationId: null, tipo: 'REELS' });
  });

  it('uma mídia que já estava guardada é atualizada no lugar (não duplica) e o vínculo antigo não se perde', async () => {
    const m = memory({ publications: { 'w1|x': 'pub-9' } });
    await run(m, provider({ midias: [listed({ mediaId: 'x', legenda: 'antiga' })] }));
    await run(m, provider({ midias: [listed({ mediaId: 'x', legenda: 'nova' })] }));
    expect(m.media.size).toBe(1);
    expect(m.media.get('w1|x')).toMatchObject({ legenda: 'nova', publicationId: 'pub-9' });
  });

  it('mídia mais velha que 30 dias é guardada e listada, mas não coletada', async () => {
    const m = memory();
    const p = provider({ midias: [listed({ mediaId: 'velha', publishedAt: new Date(NOW.getTime() - 40 * DAY) })] });
    const summary = await run(m, p);
    expect(m.media.size).toBe(1);
    expect(p.lerInsightsMidia).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ listadas: 1, coletadas: 0 });
  });

  it('só trata as empresas com conta: sem conta, nada é chamado', async () => {
    const m = memory();
    const p = provider({ midias: [listed()] });
    const summary = await run(m, p, accountsFor({}));
    expect(p.listarMidias).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ contas: 0, listadas: 0 });
  });
});

describe('coleta dos números (E10-REQ-03 a E10-REQ-08)', () => {
  it('grava uma linha por mídia, com a empresa e o horário, e chama a Meta com o tipo certo e o token da conta', async () => {
    const reel = listed({ mediaId: 'r', tipo: 'REELS', mediaType: 'VIDEO' });
    const post = listed({ mediaId: 'f' });
    const m = memory();
    const p = provider({ midias: [reel, post] });
    await run(m, p);
    expect(m.rows).toHaveLength(2);
    expect(m.rows[0]).toMatchObject({ workspaceId: 'w1', collectedAt: NOW, ok: true, motivo: null, valores: NUMBERS });
    expect(p.lerInsightsMidia).toHaveBeenCalledWith(TOKEN_1, 'r', 'REELS');
    expect(p.lerInsightsMidia).toHaveBeenCalledWith(TOKEN_1, 'f', 'FEED');
  });

  it('E10-REQ-08: cada rodada devida grava uma linha nova e as antigas não mudam', async () => {
    const m = memory();
    const p = provider({ midias: [listed({ mediaId: 'x' })] });
    await run(m, p);
    const first = { ...m.rows[0] };
    // A tentativa está a 7 horas: passou das 6 horas da primeira semana
    const later = () => new Date(NOW.getTime() + 7 * HOUR);
    await runMediaJob({ repo: m.repo, accounts: accountsFor(OK), provider: p, env: ENV, now: later });
    expect(m.rows).toHaveLength(2);
    expect(m.rows[0]).toEqual(first);
    expect(m.rows[1].collectedAt).toEqual(later());
  });

  it('antes da hora a mídia é pulada e a Meta não é chamada para os números', async () => {
    const m = memory();
    const p = provider({ midias: [listed({ mediaId: 'x' })] });
    await run(m, p);
    const again = await run(m, p);
    expect(again).toMatchObject({ coletadas: 0, puladas: 1 });
    expect(p.lerInsightsMidia).toHaveBeenCalledTimes(1);
  });

  it('número que a Meta não devolveu fica nulo, o aviso vai na linha e o zero continua zero', async () => {
    const m = memory();
    const valores = { ...EMPTY_MEDIA_VALUES, reach: 0, likes: 3 };
    const p = provider({ midias: [listed()], lerInsightsMidia: async () => ({ valores, aviso: 'Parte dos números não veio da Meta: visualizações.' }) });
    await run(m, p);
    expect(m.rows[0]).toMatchObject({ ok: true, motivo: 'Parte dos números não veio da Meta: visualizações.' });
    expect(m.rows[0].valores?.reach).toBe(0);
    expect(m.rows[0].valores?.views).toBeNull();
  });

  it('E10-REQ-07: a Meta não devolve nada: linha "sem números" (ok falso, sem valores), nunca zero', async () => {
    const m = memory();
    const p = provider({ midias: [listed()], lerInsightsMidia: async () => ({ valores: { ...EMPTY_MEDIA_VALUES } }) });
    expect(await run(m, p)).toMatchObject({ coletadas: 0, falhas: 1 });
    expect(m.rows[0]).toMatchObject({ ok: false, valores: null });
    expect(m.rows[0].motivo).toContain('Sem números');
    expect(hasNoNumbers(EMPTY_MEDIA_VALUES)).toBe(true);
    expect(hasNoNumbers({ ...EMPTY_MEDIA_VALUES, reach: 0 })).toBe(false);
  });

  it('carrossel que a Meta recusa: grava "sem números" com a explicação, sem derrubar a rodada', async () => {
    const m = memory();
    const carrossel = listed({ mediaId: 'c', tipo: 'CAROUSEL', mediaType: 'CAROUSEL_ALBUM' });
    const p = provider({
      midias: [carrossel, listed({ mediaId: 'f' })],
      lerInsightsMidia: async (_t, id) => {
        if (id === 'c') throw new MetaRefusal('A Meta recusou o pedido. (código 100)', 100, 'metric not supported');
        return { valores: NUMBERS };
      }
    });
    expect(await run(m, p)).toMatchObject({ coletadas: 1, falhas: 1 });
    const failed = m.rows.find((r) => !r.ok);
    expect(failed?.motivo).toContain('Sem números: a Meta não devolve números para este carrossel');
    expect(m.rows.find((r) => r.ok)?.valores).toEqual(NUMBERS);
  });

  it('INV-4: a Meta falha numa mídia (rede, 5xx): a linha guarda o motivo e as outras seguem', async () => {
    const m = memory();
    const p = provider({
      midias: [listed({ mediaId: 'a' }), listed({ mediaId: 'b' })],
      lerInsightsMidia: async (_t, id) => {
        if (id === 'a') throw new ApiError('Não foi possível falar com a Meta agora. Tente de novo em instantes.', 502);
        return { valores: NUMBERS };
      }
    });
    expect(await run(m, p)).toMatchObject({ coletadas: 1, falhas: 1 });
    expect(m.rows.find((r) => !r.ok)?.motivo).toContain('Não foi possível falar com a Meta');
  });

  it('erro de programação não vaza: a linha traz uma frase genérica', async () => {
    const m = memory();
    const p = provider({ midias: [listed()], lerInsightsMidia: async () => { throw new Error(`falhou com ${TOKEN_1}`); } });
    await run(m, p);
    expect(m.rows[0].motivo).toBe('Erro interno ao coletar os números.');
    expect(JSON.stringify(m.rows)).not.toContain(TOKEN_1);
  });
});

describe('limite por rodada', () => {
  const many = (n: number) => Array.from({ length: n }, () => listed());

  it('o job coleta no máximo MAX_PER_RUN e deixa o resto para a próxima rodada', async () => {
    const m = memory();
    const p = provider({ midias: many(MAX_PER_RUN + 5) });
    const summary = await run(m, p);
    expect(summary).toMatchObject({ coletadas: MAX_PER_RUN, adiadas: 5 });
    expect(p.lerInsightsMidia).toHaveBeenCalledTimes(MAX_PER_RUN);
  });

  it('o botão usa MANUAL_MAX; o limite é de toda a rodada, somando as empresas', async () => {
    const m = memory();
    const p = provider({ midias: many(30) });
    expect(await run(m, p, accountsFor(OK), { workspaceId: 'w1', force: true })).toMatchObject({ coletadas: MANUAL_MAX, adiadas: 10 });

    const m2 = memory();
    const accounts = accountsFor({ w1: account('ig-1', TOKEN_1), w2: account('ig-2', TOKEN_2) });
    const p2 = provider({ midias: many(30) });
    const out = await run(m2, p2, accounts, { max: 40 });
    expect(out.coletadas).toBe(40);
    expect(out.adiadas).toBe(20);
  });

  it('as mídias sem tentativa vão primeiro, depois a tentativa mais antiga', async () => {
    const old = listed({ mediaId: 'old' });
    const never = listed({ mediaId: 'never' });
    const recent = listed({ mediaId: 'recent' });
    const m = memory({
      stored: [old, never, recent].map((x) => ({ ...x, publicationId: null, id: `row-${x.mediaId}`, workspaceId: 'w1', igUserId: 'ig-1', lastSeenAt: NOW })),
      attempts: { 'row-old': new Date(NOW.getTime() - 20 * HOUR), 'row-recent': new Date(NOW.getTime() - 8 * HOUR) }
    });
    const p = provider({ midias: [] });
    await run(m, p, accountsFor(OK), { max: 2 });
    expect(p.lerInsightsMidia.mock.calls.map((c) => c[1])).toEqual(['never', 'old']);
  });
});

describe('conta e token (INV-6, E10-REQ-11)', () => {
  it('a Meta recusa o token (190) na lista: a conta é marcada e nada mais é chamado', async () => {
    const accounts = accountsFor(OK);
    const m = memory();
    const p = provider({ listarMidias: async () => { throw tokenRefusal(); } });
    const summary = await run(m, p, accounts);
    expect(accounts.markState).toHaveBeenCalledWith('w1', OK.w1.tokenCifrado, 'vencida', expect.stringContaining('código 190'));
    expect(p.lerInsightsMidia).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ contasRecusadas: 1, listadas: 0 });
  });

  it('a Meta recusa o token na coleta: marca a conta, grava a falha uma vez e para a coleta dela', async () => {
    const accounts = accountsFor(OK);
    const m = memory();
    const p = provider({ midias: [listed({ mediaId: 'a' }), listed({ mediaId: 'b' }), listed({ mediaId: 'c' })], lerInsightsMidia: async () => { throw tokenRefusal(); } });
    const summary = await run(m, p, accounts);
    expect(accounts.markState).toHaveBeenCalledTimes(1);
    expect(p.lerInsightsMidia).toHaveBeenCalledTimes(1);
    expect(m.rows).toHaveLength(1);
    expect(m.rows[0]).toMatchObject({ ok: false });
    expect(summary).toMatchObject({ contasRecusadas: 1, falhas: 1, adiadas: 2 });
  });

  it('a recusa de uma empresa não impede a outra', async () => {
    const accounts = accountsFor({ w1: account('ig-1', TOKEN_1), w2: account('ig-2', TOKEN_2) });
    const m = memory();
    const p = provider({
      listarMidias: async (token) => {
        if (token === TOKEN_1) throw tokenRefusal();
        return { midias: [listed({ mediaId: 'da-w2' })] };
      }
    });
    const summary = await run(m, p, accounts);
    expect(accounts.markState).toHaveBeenCalledWith('w1', expect.any(String), 'vencida', expect.any(String));
    expect(summary).toMatchObject({ contas: 2, contasRecusadas: 1, coletadas: 1 });
    expect(m.media.get('w2|da-w2')?.igUserId).toBe('ig-2');
  });

  it('conta já vencida ou revogada: não chama a Meta', async () => {
    for (const estado of ['vencida', 'revogada'] as const) {
      const p = provider({ midias: [listed()] });
      const summary = await run(memory(), p, accountsFor({ w1: account('ig-1', TOKEN_1, { estado }) }));
      expect(p.listarMidias).not.toHaveBeenCalled();
      expect(summary).toMatchObject({ contas: 0, contasRecusadas: 1 });
    }
  });

  it('outro erro da Meta na lista não marca a conta: conta como falha da lista e ainda coleta o que já estava guardado', async () => {
    const accounts = accountsFor(OK);
    const guardada = listed({ mediaId: 'guardada' });
    const m = memory({ stored: [{ ...guardada, publicationId: null, id: 'row-g', workspaceId: 'w1', igUserId: 'ig-1', lastSeenAt: NOW }] });
    const p = provider({ listarMidias: async () => { throw new MetaRefusal('A Meta recusou o pedido. (código 1)', 1); } });
    const summary = await run(m, p, accounts);
    expect(accounts.markState).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ listagemFalhou: 1, coletadas: 1 });
  });

  it('mídia guardada de outra conta (antes de reconectar com outra) não é coletada com o token novo', async () => {
    const velha = listed({ mediaId: 'da-conta-antiga' });
    const m = memory({ stored: [{ ...velha, publicationId: null, id: 'row-v', workspaceId: 'w1', igUserId: 'ig-ANTIGA', lastSeenAt: NOW }] });
    const p = provider({ midias: [] });
    await run(m, p);
    expect(p.lerInsightsMidia).not.toHaveBeenCalled();
  });

  it('INV-2: o resumo só traz contagens e o token não aparece em nenhuma linha gravada', async () => {
    const m = memory();
    const p = provider({ midias: [listed()] });
    const summary = await run(m, p);
    expect(Object.values(summary).every((v) => typeof v === 'number')).toBe(true);
    const everything = JSON.stringify({ summary, rows: m.rows, media: [...m.media.values()], upserts: m.upserts });
    expect(everything).not.toContain(TOKEN_1);
    expect(everything).not.toContain(account('ig-1', TOKEN_1).tokenCifrado);
  });

  it('sem a chave de cifra no ambiente, a rodada não começa', async () => {
    await expect(run(memory(), provider(), accountsFor(OK), { env: {} })).rejects.toBeInstanceOf(ApiError);
  });
});

describe('lista para a tela (E10-REQ-12, E10-REQ-13)', () => {
  const row = (over: Partial<ListedMediaRow> = {}): ListedMediaRow => ({
    id: 'row1',
    tipo: 'REELS',
    publishedAt: new Date('2026-12-10T15:00:00Z'),
    legenda: 'Um reel',
    permalink: 'https://www.instagram.com/reel/AAA/',
    thumbnailUrl: 'https://cdn.example/capa.jpg',
    publicationId: null,
    lastOk: null,
    lastAttempt: null,
    serie: [],
    ...over
  });

  it('traz a última coleta boa, a última tentativa e a série, e diz se foi pelo painel', async () => {
    const lastOk = { collectedAt: new Date('2026-12-12T10:00:00Z'), ok: true, motivo: 'aviso', valores: NUMBERS };
    const lastAttempt = { collectedAt: new Date('2026-12-13T10:00:00Z'), ok: false, motivo: 'Sem números', valores: null };
    const repo = {
      list: vi.fn(async () => [
        row({ lastOk, lastAttempt, publicationId: 'pub-1', serie: [{ collectedAt: lastOk.collectedAt, reach: 120, totalInteractions: 55 }] }),
        row({ id: 'row2' })
      ])
    };
    const out = await listMedia(repo, 'w1');
    expect(repo.list).toHaveBeenCalledWith('w1', MEDIA_LIST_LIMIT);
    expect(out[0]).toMatchObject({
      id: 'row1',
      origem: 'painel',
      ultima: { collectedAt: '2026-12-12T10:00:00.000Z', valores: NUMBERS, aviso: 'aviso' },
      tentativa: { ok: false, motivo: 'Sem números' },
      serie: [{ collectedAt: '2026-12-12T10:00:00.000Z', reach: 120, interactions: 55 }]
    });
    expect(out[1]).toMatchObject({ origem: 'instagram', ultima: null, tentativa: null, serie: [] });
  });

  it('INV-2: a resposta não leva token nem o ID da mídia na Meta e corta a legenda longa', async () => {
    const repo = { list: async () => [row({ legenda: 'x'.repeat(500) })] };
    const out = await listMedia(repo, 'w1');
    expect(out[0].legenda.length).toBeLessThanOrEqual(201);
    const text = JSON.stringify(out);
    expect(text).not.toContain(TOKEN_1);
    expect(Object.keys(out[0])).not.toContain('mediaId');
    expect(text).not.toContain('tokenCifrado');
  });
});
