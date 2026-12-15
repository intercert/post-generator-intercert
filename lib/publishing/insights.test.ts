import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { MetaRefusal } from '@/lib/publishing/instagram-meta';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import {
  EARLY_INTERVAL_MS,
  LATE_INTERVAL_MS,
  LIST_LIMIT,
  MANUAL_MAX,
  MANUAL_MIN_GAP_MS,
  MAX_PER_RUN,
  TOLERANCE_MS,
  WINDOW_MS,
  isDue,
  listInsights,
  runInsightsJob,
  type InsightCandidate,
  type InsightListRepo,
  type InsightRepo,
  type ListedPost,
  type NewInsight
} from '@/lib/publishing/insights';
import { encryptToken, type Env } from '@/lib/publishing/token-vault';
import type { InsightValues, PublishingProvider } from '@/lib/publishing/types';

const KEY = Buffer.alloc(32, 5);
const ENV = { TOKEN_ENCRYPTION_KEY: KEY.toString('base64') };
const NOW = new Date('2026-12-20T12:00:00Z');
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const TOKEN_1 = 'EAAa-token-empresa-1-' + 'a'.repeat(40);
const TOKEN_2 = 'EAAa-token-empresa-2-' + 'b'.repeat(40);

const NUMBERS: InsightValues = { reach: 120, saved: 7, shares: 3, likes: 40, comments: 5, total_interactions: 55 };

let seq = 0;
const candidate = (over: Partial<InsightCandidate> = {}): InsightCandidate => ({
  publicationId: `pub${++seq}`,
  workspaceId: 'w1',
  igUserId: 'ig-1',
  mediaId: `media${seq}`,
  publishedAt: new Date(NOW.getTime() - 2 * DAY),
  lastAttemptAt: null,
  ...over
});

function memory(initial: InsightCandidate[]) {
  const rows: NewInsight[] = [];
  const repo: InsightRepo = {
    candidates: async (since, limit, workspaceId) =>
      initial.filter((c) => c.publishedAt >= since && (!workspaceId || c.workspaceId === workspaceId)).slice(0, limit),
    record: async (insight) => {
      rows.push(insight);
    }
  };
  return { repo, rows };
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
const accountsFor = (map: Record<string, StoredAccount | null>): AccountRepo & { find: ReturnType<typeof vi.fn>; markState: ReturnType<typeof vi.fn> } => ({
  find: vi.fn(async (w: string) => map[w] ?? null),
  replace: vi.fn(),
  remove: vi.fn(),
  markState: vi.fn(async () => true)
});
const OK = { w1: account('ig-1', TOKEN_1) };

const provider = (fn?: PublishingProvider['lerInsights']) => ({ lerInsights: vi.fn(fn ?? (async () => ({ valores: NUMBERS }))) });
const now = () => NOW;
const run = (m: ReturnType<typeof memory>, p = provider(), accounts: AccountRepo = accountsFor(OK), env: Env = ENV) =>
  runInsightsJob({ repo: m.repo, accounts, provider: p, env, now });

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('cadência (E03-REQ-03, E03-REQ-08)', () => {
  const at = (ageMs: number, lastAgoMs: number | null, over: Partial<InsightCandidate> = {}) =>
    candidate({ publishedAt: new Date(NOW.getTime() - ageMs), lastAttemptAt: lastAgoMs === null ? null : new Date(NOW.getTime() - lastAgoMs), ...over });

  it('nunca tentado: está na hora', () => {
    expect(isDue(at(1 * HOUR, null), NOW)).toBe(true);
  });

  it('primeira semana: a cada 6 horas, com tolerância para o atraso do agendador', () => {
    expect(isDue(at(3 * DAY, 7 * HOUR), NOW)).toBe(true);
    expect(isDue(at(3 * DAY, EARLY_INTERVAL_MS), NOW)).toBe(true);
    expect(isDue(at(3 * DAY, EARLY_INTERVAL_MS - TOLERANCE_MS - 1000), NOW)).toBe(false);
    expect(isDue(at(3 * DAY, EARLY_INTERVAL_MS - TOLERANCE_MS), NOW)).toBe(true);
    expect(isDue(at(3 * DAY, 2 * HOUR), NOW)).toBe(false);
  });

  it('depois da primeira semana: a cada 24 horas', () => {
    expect(isDue(at(10 * DAY, 20 * HOUR), NOW)).toBe(false);
    expect(isDue(at(10 * DAY, 25 * HOUR), NOW)).toBe(true);
    expect(isDue(at(10 * DAY, LATE_INTERVAL_MS - TOLERANCE_MS), NOW)).toBe(true);
    expect(isDue(at(10 * DAY, 7 * HOUR), NOW)).toBe(false);
  });

  it('além de 30 dias: nunca', () => {
    expect(isDue(at(WINDOW_MS - HOUR, 2 * DAY), NOW)).toBe(true);
    expect(isDue(at(WINDOW_MS + HOUR, null), NOW)).toBe(false);
    expect(isDue(at(31 * DAY, 3 * DAY), NOW)).toBe(false);
  });

  it('sem ID do post: tenta uma vez para registrar a falha e não repete', () => {
    expect(isDue(at(2 * DAY, null, { mediaId: null }), NOW)).toBe(true);
    expect(isDue(at(2 * DAY, 30 * DAY, { mediaId: null }), NOW)).toBe(false);
  });
});

describe('job de insights', () => {
  it('E03-REQ-01: coleta o post e grava a linha com a empresa da publicação, o horário e os números', async () => {
    const c = candidate();
    const m = memory([c]);
    const p = provider();
    expect(await run(m, p)).toEqual({ coletadas: 1, falhas: 0, puladas: 0, adiadas: 0 });
    expect(m.rows).toEqual([{ workspaceId: 'w1', publicationId: c.publicationId, collectedAt: NOW, ok: true, motivo: null, valores: NUMBERS }]);
    expect(p.lerInsights).toHaveBeenCalledWith(TOKEN_1, c.mediaId);
  });

  it('E03-REQ-02: cada rodada devida grava uma linha nova, e a anterior não muda', async () => {
    const c = candidate();
    const m = memory([c]);
    await run(m);
    const first = { ...m.rows[0] };
    c.lastAttemptAt = new Date(NOW.getTime() - 7 * HOUR);
    await run(m);
    expect(m.rows).toHaveLength(2);
    expect(m.rows[0]).toEqual(first);
  });

  it('E03-REQ-03: pula quem não está na hora e conta como pulada; não chama a Meta', async () => {
    const m = memory([candidate({ lastAttemptAt: new Date(NOW.getTime() - 1 * HOUR) }), candidate({ publishedAt: new Date(NOW.getTime() - 40 * DAY) })]);
    const p = provider();
    expect(await run(m, p)).toEqual({ coletadas: 0, falhas: 0, puladas: 1, adiadas: 0 });
    expect(m.rows).toHaveLength(0);
    expect(p.lerInsights).not.toHaveBeenCalled();
  });

  it('E03-REQ-04: zero verdadeiro é gravado como zero; número ausente como nulo', async () => {
    const m = memory([candidate()]);
    await run(m, provider(async () => ({ valores: { ...NUMBERS, reach: 0, saved: null } })));
    expect(m.rows[0].valores).toMatchObject({ reach: 0, saved: null });
  });

  it('E03-REQ-04: nenhum número devolvido vira falha explicando o atraso da Meta, e não uma linha de zeros', async () => {
    const m = memory([candidate()]);
    const empty = Object.fromEntries(Object.keys(NUMBERS).map((k) => [k, null])) as InsightValues;
    expect(await run(m, provider(async () => ({ valores: empty })))).toMatchObject({ coletadas: 0, falhas: 1 });
    expect(m.rows[0]).toMatchObject({ ok: false, valores: null });
    expect(m.rows[0].motivo).toContain('48 horas');
  });

  it('E03-REQ-06: cada empresa usa a própria conta; a falha de uma não impede as outras', async () => {
    const a = candidate({ workspaceId: 'w1', igUserId: 'ig-1' });
    const b = candidate({ workspaceId: 'w2', igUserId: 'ig-2' });
    const c = candidate({ workspaceId: 'w3', igUserId: 'ig-3' });
    const m = memory([a, b, c]);
    const p = provider();
    const accounts = accountsFor({ w1: account('ig-1', TOKEN_1), w2: account('ig-2', TOKEN_2) });
    expect(await run(m, p, accounts)).toMatchObject({ coletadas: 2, falhas: 1 });
    expect(p.lerInsights.mock.calls.map((x) => x[0])).toEqual([TOKEN_1, TOKEN_2]);
    expect(m.rows.map((r) => [r.workspaceId, r.ok])).toEqual([['w1', true], ['w2', true], ['w3', false]]);
    expect(m.rows[2].motivo).toContain('Conecte o Instagram');
  });

  it('lê a conta uma vez por empresa em cada rodada', async () => {
    const m = memory([candidate(), candidate(), candidate()]);
    const accounts = accountsFor(OK);
    await run(m, provider(), accounts);
    expect(accounts.find).toHaveBeenCalledTimes(1);
  });

  it('E03-REQ-07: a Meta recusa e o motivo é gravado; o job segue com os demais', async () => {
    const m = memory([candidate(), candidate()]);
    let calls = 0;
    const p = provider(async () => {
      if (++calls === 1) throw new ApiError('O token foi recusado pela Meta: está inválido, vencido ou sem permissão. (código 190)', 400);
      return { valores: NUMBERS };
    });
    expect(await run(m, p)).toMatchObject({ coletadas: 1, falhas: 1 });
    expect(m.rows[0]).toMatchObject({ ok: false, valores: null });
    expect(m.rows[0].motivo).toContain('código 190');
  });

  it('E01-REQ-07: a Meta recusa o token na coleta: a conta é marcada e a falha vira linha com o motivo', async () => {
    const m = memory([candidate()]);
    const accounts = accountsFor(OK);
    const p = provider(async () => {
      throw new MetaRefusal('O token foi recusado (código 190)', 190, 'Session has expired');
    });
    expect(await run(m, p, accounts)).toMatchObject({ coletadas: 0, falhas: 1 });
    expect(m.rows[0]).toMatchObject({ ok: false });
    expect(accounts.markState).toHaveBeenCalledWith('w1', OK.w1.tokenCifrado, 'vencida', expect.stringContaining('código 190'));
  });

  it('E01-REQ-07: depois da recusa, os outros posts da mesma conta nem chamam a Meta', async () => {
    const stored = { w1: account('ig-1', TOKEN_1) as StoredAccount };
    const accounts = accountsFor(stored);
    accounts.markState = vi.fn(async (_w: string, _t: string, estado: StoredAccount['estado'], motivo: string | null) => {
      stored.w1 = { ...stored.w1, estado, motivo };
      return true;
    });
    const m = memory([candidate(), candidate(), candidate()]);
    const p = provider(async () => {
      throw new MetaRefusal('recusado (código 190)', 190, 'Session has expired');
    });
    expect(await run(m, p, accounts)).toMatchObject({ coletadas: 0, falhas: 3 });
    expect(p.lerInsights).toHaveBeenCalledTimes(1);
    expect(m.rows[1].motivo).toContain('vencida');
  });

  it('E01-REQ-11: erro de permissão na coleta não muda o estado da conta', async () => {
    const accounts = accountsFor(OK);
    await run(memory([candidate()]), provider(async () => { throw new MetaRefusal('sem permissão (código 10)', 10, 'denied'); }), accounts);
    expect(accounts.markState).not.toHaveBeenCalled();
  });

  it('E03-REQ-07: números parciais são gravados com o aviso', async () => {
    const m = memory([candidate()]);
    await run(m, provider(async () => ({ valores: { ...NUMBERS, saved: null }, aviso: 'Parte dos números não veio da Meta: salvamentos.' })));
    expect(m.rows[0]).toMatchObject({ ok: true, motivo: 'Parte dos números não veio da Meta: salvamentos.' });
    expect(m.rows[0].valores?.saved).toBeNull();
  });

  it('E03-REQ-07: conta vencida, revogada ou de outro ID falha sem chamar a Meta', async () => {
    for (const [acc, texto] of [
      [account('ig-1', TOKEN_1, { estado: 'vencida' }), 'vencida'],
      [account('ig-1', TOKEN_1, { estado: 'revogada' }), 'revogada'],
      [account('ig-outra', TOKEN_1), 'não é a que publicou']
    ] as const) {
      const m = memory([candidate()]);
      const p = provider();
      await run(m, p, accountsFor({ w1: acc }));
      expect(m.rows[0].ok, texto).toBe(false);
      expect(m.rows[0].motivo).toContain(texto);
      expect(p.lerInsights).not.toHaveBeenCalled();
    }
  });

  it('E03-REQ-08: publicada sem ID do post grava uma falha, sem chamar a Meta, e não se repete', async () => {
    const c = candidate({ mediaId: null });
    const m = memory([c]);
    const p = provider();
    expect(await run(m, p)).toMatchObject({ falhas: 1 });
    expect(m.rows[0].motivo).toContain('não guardou o ID');
    expect(p.lerInsights).not.toHaveBeenCalled();

    c.lastAttemptAt = m.rows[0].collectedAt;
    c.publishedAt = new Date(NOW.getTime() - 20 * DAY);
    await runInsightsJob({ repo: m.repo, accounts: accountsFor(OK), provider: p, env: ENV, now: () => new Date(NOW.getTime() + 3 * DAY) });
    expect(m.rows).toHaveLength(1);
  });

  it('limita a rodada, os sem tentativa primeiro e depois os de tentativa mais antiga', async () => {
    const velhas = Array.from({ length: MAX_PER_RUN }, (_, i) => candidate({ lastAttemptAt: new Date(NOW.getTime() - (10 + i) * HOUR) }));
    const nova = candidate({ lastAttemptAt: null });
    const maisAntiga = velhas[velhas.length - 1];
    const m = memory([...velhas, nova]);
    const summary = await run(m);
    expect(summary).toMatchObject({ coletadas: MAX_PER_RUN, adiadas: 1 });
    expect(m.rows[0].publicationId).toBe(nova.publicationId);
    expect(m.rows.map((r) => r.publicationId)).toContain(maisAntiga.publicationId);
    expect(m.rows.map((r) => r.publicationId)).not.toContain(velhas[0].publicationId);
  });

  it('sem a chave de cifra a rodada recusa antes de ler qualquer coisa', async () => {
    const m = memory([candidate()]);
    const p = provider();
    const repoSpy = vi.spyOn(m.repo, 'candidates');
    await expect(run(m, p, accountsFor(OK), {})).rejects.toMatchObject({ status: 503 });
    expect(repoSpy).not.toHaveBeenCalled();
    expect(p.lerInsights).not.toHaveBeenCalled();
  });

  it('erro inesperado no provedor vira falha genérica; não grava nem registra o token', async () => {
    const m = memory([candidate()]);
    await run(m, provider(async () => {
      throw new Error(`falha com ${TOKEN_1}`);
    }));
    expect(m.rows[0]).toMatchObject({ ok: false });
    expect(JSON.stringify(m.rows)).not.toContain(TOKEN_1);
    expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain(TOKEN_1);
  });

  it('se a gravação falha, conta como falha e segue com os demais', async () => {
    const m = memory([candidate(), candidate()]);
    let calls = 0;
    const original = m.repo.record;
    m.repo.record = async (insight) => {
      if (++calls === 1) throw new Error('banco fora');
      return original(insight);
    };
    expect(await run(m)).toMatchObject({ coletadas: 1, falhas: 1 });
  });
});

describe('botão "Atualizar insights" (E03-REQ-11)', () => {
  const press = (m: ReturnType<typeof memory>, workspaceId: string, p = provider(), accounts: AccountRepo = accountsFor(OK)) =>
    runInsightsJob({ repo: m.repo, accounts, provider: p, env: ENV, now, workspaceId, force: true, max: MANUAL_MAX });

  it('ignora a cadência de 6 horas: coleta um post tentado há 2 horas', async () => {
    const m = memory([candidate({ lastAttemptAt: new Date(NOW.getTime() - 2 * HOUR) })]);
    expect(await press(m, 'w1')).toMatchObject({ coletadas: 1, puladas: 0 });
  });

  it('pula quem foi tentado há menos de 1 minuto, e a Meta não é chamada em dobro', async () => {
    const m = memory([candidate({ lastAttemptAt: new Date(NOW.getTime() - MANUAL_MIN_GAP_MS + 1000) })]);
    const p = provider();
    expect(await press(m, 'w1', p)).toMatchObject({ coletadas: 0, puladas: 1 });
    expect(p.lerInsights).not.toHaveBeenCalled();
  });

  it('com 1 minuto exato já coleta', () => {
    expect(isDue(candidate({ lastAttemptAt: new Date(NOW.getTime() - MANUAL_MIN_GAP_MS) }), NOW, true)).toBe(true);
  });

  it('só toca a empresa do pedido', async () => {
    const m = memory([candidate({ workspaceId: 'w1', igUserId: 'ig-1' }), candidate({ workspaceId: 'w2', igUserId: 'ig-2' })]);
    const accounts = accountsFor({ w1: account('ig-1', TOKEN_1), w2: account('ig-2', TOKEN_2) });
    const p = provider();
    expect(await press(m, 'w1', p, accounts)).toMatchObject({ coletadas: 1 });
    expect(m.rows.map((r) => r.workspaceId)).toEqual(['w1']);
    expect(p.lerInsights.mock.calls.map((x) => x[0])).toEqual([TOKEN_1]);
    expect(accounts.find).not.toHaveBeenCalledWith('w2');
  });

  it('respeita a janela de 30 dias', async () => {
    const m = memory([candidate({ publishedAt: new Date(NOW.getTime() - 31 * DAY) })]);
    expect(await press(m, 'w1')).toMatchObject({ coletadas: 0, falhas: 0 });
  });

  it('coleta no máximo 20 por clique; o resto fica para o próximo', async () => {
    const todos = Array.from({ length: MANUAL_MAX + 3 }, (_, i) => candidate({ lastAttemptAt: new Date(NOW.getTime() - (2 + i) * HOUR) }));
    const m = memory(todos);
    expect(await press(m, 'w1')).toMatchObject({ coletadas: MANUAL_MAX, adiadas: 3 });
  });

  it('a falha da Meta vira linha com o motivo e entra no resumo', async () => {
    const m = memory([candidate()]);
    const p = provider(async () => {
      throw new ApiError('Não foi possível falar com a Meta agora. Tente de novo em instantes.', 502);
    });
    expect(await press(m, 'w1', p)).toMatchObject({ coletadas: 0, falhas: 1 });
    expect(m.rows[0]).toMatchObject({ ok: false });
    expect(m.rows[0].motivo).toContain('Meta');
  });

  it('sem o modo botão, o job continua pulando quem foi tentado há 2 horas', async () => {
    const m = memory([candidate({ lastAttemptAt: new Date(NOW.getTime() - 2 * HOUR) })]);
    expect(await run(m)).toMatchObject({ coletadas: 0, puladas: 1 });
  });
});

describe('lista para a tela (E03-REQ-09)', () => {
  const listed = (over: Partial<ListedPost> = {}): ListedPost => ({
    publicationId: `pub${++seq}`,
    date: '2026-12-18',
    slot: 1,
    publishedAt: new Date(NOW.getTime() - DAY),
    legenda: 'Legenda curta',
    lastOk: null,
    lastAttempt: null,
    ...over
  });
  const collected = (over: Record<string, unknown> = {}) => ({ collectedAt: new Date(NOW.getTime() - HOUR), ok: true, motivo: null, valores: NUMBERS, ...over });
  const repoWith = (posts: ListedPost[]): InsightListRepo & { list: ReturnType<typeof vi.fn> } => ({ list: vi.fn(async () => posts) });

  it('devolve a última coleta boa com a data, e o post sem coleta sem números', async () => {
    const repo = repoWith([listed({ lastOk: collected(), lastAttempt: collected() }), listed()]);
    const [com, sem] = await listInsights(repo, 'w1');
    expect(com.ultima).toEqual({ collectedAt: new Date(NOW.getTime() - HOUR).toISOString(), valores: NUMBERS, aviso: null });
    expect(com.tentativa).toMatchObject({ ok: true });
    expect(sem).toMatchObject({ ultima: null, tentativa: null });
    expect(repo.list).toHaveBeenCalledWith('w1', LIST_LIMIT);
  });

  it('INV-4: a falha mais recente aparece ao lado dos últimos números bons', async () => {
    const repo = repoWith([listed({ lastOk: collected(), lastAttempt: collected({ ok: false, motivo: 'A Meta recusou o pedido.', valores: null }) })]);
    const [item] = await listInsights(repo, 'w1');
    expect(item.ultima?.valores).toEqual(NUMBERS);
    expect(item.tentativa).toMatchObject({ ok: false, motivo: 'A Meta recusou o pedido.' });
  });

  it('o aviso de números parciais acompanha a coleta boa', async () => {
    const repo = repoWith([listed({ lastOk: collected({ motivo: 'Parte dos números não veio da Meta: salvamentos.' }) })]);
    expect((await listInsights(repo, 'w1'))[0].ultima?.aviso).toContain('salvamentos');
  });

  it('corta a legenda e não deixa escapar ID da mídia nem token', async () => {
    const repo = repoWith([listed({ legenda: 'x'.repeat(300), lastOk: collected() })]);
    const [item] = await listInsights(repo, 'w1');
    expect(item.legenda.length).toBeLessThanOrEqual(121);
    expect(item.legenda.endsWith('…')).toBe(true);
    expect(Object.keys(item).sort()).toEqual(['date', 'legenda', 'publicationId', 'publishedAt', 'slot', 'tentativa', 'ultima']);
  });
});

