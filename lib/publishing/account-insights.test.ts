import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api-error';
import {
  AUDIENCE_INTERVAL_MS,
  MIN_FOLLOWERS_FOR_AUDIENCE,
  WINDOW_DAYS,
  addDays,
  daysDue,
  runAccountDailyJob,
  runAudienceJob,
  saoPauloDay,
  windowDays,
  type AccountInsightRepo,
  type NewAudienceRow,
  type NewDailyRow
} from '@/lib/publishing/account-insights';
import { EMPTY_DAILY } from '@/lib/publishing/account-insights-types';
import type { AccountInsightsProvider } from '@/lib/publishing/instagram-account-insights';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { encryptToken } from '@/lib/publishing/token-vault';

const KEY = Buffer.alloc(32, 7);
const ENV = { TOKEN_ENCRYPTION_KEY: KEY.toString('base64') };
const NOW = new Date('2026-12-16T15:00:00Z');
const HOUR = 3600 * 1000;
const TOKEN = 'EAAa-token-empresa-1-' + 'a'.repeat(40);

const account = (over: Partial<StoredAccount> = {}): StoredAccount => ({
  igUserId: 'ig-1',
  username: 'conta',
  tokenCifrado: encryptToken(TOKEN, KEY),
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

/** Repositório em memória: guarda as linhas gravadas e responde "qual foi a última de cada dia". */
function memory(initial: { days?: Record<string, { collectedAt: Date; provisional: boolean }>; audienceAt?: Date | null; workspaces?: string[] } = {}) {
  const daily: NewDailyRow[] = [];
  const audience: NewAudienceRow[] = [];
  const repo: AccountInsightRepo = {
    workspaces: async (only) => (initial.workspaces ?? ['w1']).filter((w) => !only || w === only),
    lastDays: async (_w, _ig, days) => new Map(days.flatMap((d) => (initial.days?.[d] ? [[d, initial.days[d]] as const] : []))),
    recordDay: async (row) => void daily.push(row),
    lastAudienceAt: async () => initial.audienceAt ?? null,
    recordAudience: async (row) => void audience.push(row)
  };
  return { repo, daily, audience };
}

function fakeProvider(over: Partial<AccountInsightsProvider> = {}) {
  const provider = {
    lerSeguidores: vi.fn(async () => 4612),
    lerDia: vi.fn(async () => ({ valores: { ...EMPTY_DAILY, reach: 100, totalInteractions: 10 }, recusadas: [] })),
    lerNovosSeguidores: vi.fn(async (_t: string, _i: string, first: string) => ({ [first]: 3 })),
    lerPublico: vi.fn(async () => ({ ageGender: [{ age: '25-34', gender: 'F' as const, value: 10 }], cities: null, countries: null, engaged: null, online: null, avisos: ['Sem dado de cidades.'] })),
    ...over
  } satisfies AccountInsightsProvider;
  return provider;
}

const run = (m: ReturnType<typeof memory>, provider: AccountInsightsProvider, accounts: AccountRepo = accountsFor({ w1: account() }), extra = {}) =>
  runAccountDailyJob({ repo: m.repo, accounts, provider, env: ENV, now: () => NOW, ...extra });

describe('dias da coleta', () => {
  it('o "hoje" é o de São Paulo e a janela termina ontem, com 30 dias', () => {
    // 01:00 UTC ainda é o dia anterior em São Paulo
    expect(saoPauloDay(new Date('2026-12-16T01:00:00Z'))).toBe('2026-12-15');
    const days = windowDays(NOW);
    expect(days).toHaveLength(WINDOW_DAYS);
    expect(days[days.length - 1]).toBe('2026-12-15');
    expect(days[0]).toBe(addDays('2026-12-15', -29));
  });

  it('coleta o dia sem linha e o provisório antigo, e pula o definitivo e o provisório recém-lido', () => {
    const days = ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15'];
    const last = new Map([
      ['2026-12-12', { collectedAt: new Date(NOW.getTime() - 30 * HOUR), provisional: false }],
      ['2026-12-13', { collectedAt: new Date(NOW.getTime() - 10 * HOUR), provisional: true }],
      ['2026-12-14', { collectedAt: new Date(NOW.getTime() - 1 * HOUR), provisional: true }]
    ]);
    expect(daysDue(days, last, NOW, false)).toEqual(['2026-12-13', '2026-12-15']);
    // no botão, o provisório lido há 1 hora também é refeito
    expect(daysDue(days, last, NOW, true)).toEqual(['2026-12-13', '2026-12-14', '2026-12-15']);
  });
});

describe('coleta diária', () => {
  it('na primeira vez preenche os 30 dias para trás, uma linha nova por dia', async () => {
    const m = memory();
    const provider = fakeProvider();
    const summary = await run(m, provider);
    expect(summary).toEqual({ contas: 1, puladas: 0, falhas: 0, gravadas: 30 });
    expect(m.daily.map((r) => r.day)).toEqual(windowDays(NOW));
    expect(provider.lerDia).toHaveBeenCalledTimes(30);
    // seguidores novos: uma só chamada de série para todos os dias
    expect(provider.lerNovosSeguidores).toHaveBeenCalledTimes(1);
    expect(m.daily[0].newFollowers).toBe(3);
    expect(m.daily[1].newFollowers).toBeNull();
  });

  it('só o dia mais recente leva o total de seguidores, e só ele e o anterior são provisórios', async () => {
    const m = memory();
    await run(m, fakeProvider());
    const withFollowers = m.daily.filter((r) => r.followersCount !== null);
    expect(withFollowers.map((r) => r.day)).toEqual(['2026-12-15']);
    expect(withFollowers[0].followersCount).toBe(4612);
    expect(m.daily.filter((r) => r.provisional).map((r) => r.day)).toEqual(['2026-12-14', '2026-12-15']);
  });

  it('numa segunda rodada coleta só ontem e os provisórios, nunca altera uma linha antiga', async () => {
    const days = windowDays(NOW);
    const known = Object.fromEntries(days.slice(0, -2).map((d) => [d, { collectedAt: new Date(NOW.getTime() - 24 * HOUR), provisional: false }]));
    known['2026-12-14'] = { collectedAt: new Date(NOW.getTime() - 20 * HOUR), provisional: true };
    const m = memory({ days: known });
    const provider = fakeProvider();
    await run(m, provider);
    expect(m.daily.map((r) => r.day)).toEqual(['2026-12-14', '2026-12-15']);
    expect(provider.lerNovosSeguidores).toHaveBeenCalledWith(TOKEN, 'ig-1', '2026-12-14', '2026-12-15');
  });

  it('não chama a Meta quando tudo está em dia', async () => {
    const days = windowDays(NOW);
    const m = memory({ days: Object.fromEntries(days.map((d) => [d, { collectedAt: new Date(NOW.getTime() - 24 * HOUR), provisional: false }])) });
    const provider = fakeProvider();
    expect(await run(m, provider)).toMatchObject({ contas: 1, gravadas: 0 });
    expect(provider.lerSeguidores).not.toHaveBeenCalled();
  });

  it('o dia sem número da Meta fica nulo, nunca zero (E09-REQ-07)', async () => {
    const m = memory();
    await run(m, fakeProvider({ lerDia: vi.fn(async () => ({ valores: { ...EMPTY_DAILY }, recusadas: [] })) }));
    expect(m.daily[5]).toMatchObject({ reach: null, profileViews: null, totalInteractions: null, profileLinksTaps: null });
  });

  it('métrica recusada: grava as demais, avisa o motivo e não pede a recusada nos outros dias', async () => {
    const m = memory();
    const lerDia = vi.fn(async (_t: string, _i: string, _d: string, ignorar?: ReadonlySet<string>) => ({
      valores: { ...EMPTY_DAILY, reach: 50 },
      recusadas: ignorar?.has('views') ? [] : (['views'] as const).slice()
    }));
    await run(m, fakeProvider({ lerDia: lerDia as unknown as AccountInsightsProvider['lerDia'] }));
    expect(m.daily).toHaveLength(30);
    expect(m.daily.every((r) => r.reach === 50)).toBe(true);
    expect(m.daily[0].motivo).toContain('visualizações');
    expect(m.daily[29].motivo).toContain('visualizações');
    // do segundo dia em diante a métrica recusada vai na lista a ignorar
    expect((lerDia.mock.calls[1] as unknown[])[3]).toEqual(new Set(['views']));
  });

  it('seguidores novos recusados viram aviso e as demais métricas seguem', async () => {
    const m = memory();
    const refusal = new MetaRefusal('A Meta recusou o pedido. (código 100)', 100, 'x');
    await run(m, fakeProvider({ lerNovosSeguidores: vi.fn(async () => Promise.reject(refusal)) }));
    expect(m.daily).toHaveLength(30);
    expect(m.daily[0].newFollowers).toBeNull();
    expect(m.daily[0].motivo).toContain('seguidores novos');
    expect(m.daily[0].reach).toBe(100);
  });

  it('token recusado (190) marca a conta e para a coleta dela (E09-REQ-10, INV-6)', async () => {
    const m = memory();
    const accounts = accountsFor({ w1: account() });
    const refusal = new MetaRefusal('O token foi recusado pela Meta. (código 190)', 190, 'Error validating access token: Session has expired');
    const provider = fakeProvider({ lerDia: vi.fn(async () => Promise.reject(refusal)) });
    const summary = await run(m, provider, accounts);
    expect(summary).toMatchObject({ contas: 0, falhas: 1, gravadas: 0 });
    expect(provider.lerDia).toHaveBeenCalledTimes(1);
    expect(accounts.markState).toHaveBeenCalledWith('w1', expect.any(String), 'vencida', expect.stringContaining('190'));
    expect(m.daily).toHaveLength(0);
  });

  it('outras recusas (10, 200) não mexem no estado da conta', async () => {
    const accounts = accountsFor({ w1: account() });
    const provider = fakeProvider({ lerSeguidores: vi.fn(async () => Promise.reject(new MetaRefusal('sem permissão', 10, 'x'))) });
    const summary = await run(memory(), provider, accounts);
    expect(summary.falhas).toBe(1);
    expect(accounts.markState).not.toHaveBeenCalled();
  });

  it('conta vencida, revogada ou ausente é pulada sem chamar a Meta', async () => {
    const provider = fakeProvider();
    for (const accounts of [accountsFor({ w1: account({ estado: 'vencida' }) }), accountsFor({ w1: account({ estado: 'revogada' }) }), accountsFor({})]) {
      expect(await run(memory(), provider, accounts)).toMatchObject({ contas: 0, puladas: 1 });
    }
    expect(provider.lerSeguidores).not.toHaveBeenCalled();
  });

  it('cada empresa usa a própria conta; a falha de uma não impede a outra (INV-3)', async () => {
    const m = memory({ workspaces: ['w1', 'w2'] });
    const other = 'EAAa-token-empresa-2-' + 'b'.repeat(40);
    const accounts = accountsFor({ w1: account({ igUserId: 'ig-1' }), w2: account({ igUserId: 'ig-2', tokenCifrado: encryptToken(other, KEY) }) });
    const lerSeguidores = vi.fn(async (token: string) => {
      if (token === TOKEN) throw new ApiError('Não foi possível falar com a Meta agora.', 502);
      return 10;
    });
    const summary = await run(m, fakeProvider({ lerSeguidores }), accounts);
    expect(summary).toMatchObject({ contas: 1, falhas: 1 });
    expect(new Set(m.daily.map((r) => r.workspaceId))).toEqual(new Set(['w2']));
    expect(m.daily.every((r) => r.igUserId === 'ig-2')).toBe(true);
  });

  it('o botão trata só a empresa do pedido', async () => {
    const m = memory({ workspaces: ['w1', 'w2'] });
    await run(m, fakeProvider(), accountsFor({ w1: account(), w2: account() }), { workspaceId: 'w2', force: true });
    expect(new Set(m.daily.map((r) => r.workspaceId))).toEqual(new Set(['w2']));
  });

  it('nenhuma linha gravada nem resumo contém o token', async () => {
    const m = memory();
    const summary = await run(m, fakeProvider());
    expect(JSON.stringify([m.daily, summary])).not.toContain(TOKEN);
  });
});

describe('token sem a permissão de insights (código 10)', () => {
  const gap = () => new MetaRefusal('A Meta recusou o acesso: falta permissão para esta conta.', 10);

  it('grava só o total de seguidores no dia mais recente e não pede cada métrica', async () => {
    const m = memory();
    const provider = fakeProvider({ lerNovosSeguidores: vi.fn(async () => Promise.reject(gap())) });
    const summary = await run(m, provider);
    expect(summary).toEqual({ contas: 1, puladas: 0, falhas: 0, gravadas: 1 });
    expect(provider.lerDia).not.toHaveBeenCalled();
    expect(m.daily).toHaveLength(1);
    expect(m.daily[0]).toMatchObject({ day: '2026-12-15', followersCount: 4612, reach: null, newFollowers: null });
    expect(m.daily[0].motivo).toContain('instagram_manage_insights');
  });

  it('não marca a conta como recusada (a permissão falta, o token vale)', async () => {
    const accounts = accountsFor({ w1: account() });
    await run(memory(), fakeProvider({ lerNovosSeguidores: vi.fn(async () => Promise.reject(gap())) }), accounts);
    expect(accounts.markState).not.toHaveBeenCalled();
  });

  it('o dia que ficou sem linha é coletado inteiro quando a permissão chegar', async () => {
    const m = memory();
    await run(m, fakeProvider());
    expect(m.daily).toHaveLength(30);
  });

  it('o público grava só o total de seguidores e o aviso', async () => {
    const m = memory();
    const provider = fakeProvider({ lerPublico: vi.fn(async () => Promise.reject(gap())) });
    const summary = await runAudienceJob({ repo: m.repo, accounts: accountsFor({ w1: account() }), provider, env: ENV, now: () => NOW });
    expect(summary).toMatchObject({ gravadas: 1, falhas: 0 });
    expect(m.audience[0]).toMatchObject({ followersCount: 4612, ageGender: null, online: null });
    expect(m.audience[0].motivo).toContain('instagram_manage_insights');
  });
});

describe('coleta semanal do público', () => {
  const runAudience = (m: ReturnType<typeof memory>, provider: AccountInsightsProvider, extra = {}) =>
    runAudienceJob({ repo: m.repo, accounts: accountsFor({ w1: account() }), provider, env: ENV, now: () => NOW, ...extra });

  it('grava uma linha com o público e os avisos', async () => {
    const m = memory();
    expect(await runAudience(m, fakeProvider())).toMatchObject({ contas: 1, gravadas: 1 });
    expect(m.audience[0]).toMatchObject({ workspaceId: 'w1', followersCount: 4612, motivo: 'Sem dado de cidades.' });
    expect(m.audience[0].ageGender).toHaveLength(1);
  });

  it('conta com menos de 100 seguidores não pede demografia: grava só o total e o motivo', async () => {
    const m = memory();
    const provider = fakeProvider({ lerSeguidores: vi.fn(async () => MIN_FOLLOWERS_FOR_AUDIENCE - 1) });
    await runAudience(m, provider);
    expect(provider.lerPublico).not.toHaveBeenCalled();
    expect(m.audience[0]).toMatchObject({ followersCount: 99, ageGender: null, cities: null, online: null });
    expect(m.audience[0].motivo).toContain('100 seguidores');
  });

  it('só lê de novo depois de uma semana (o botão, depois de 24 horas)', async () => {
    const recent = memory({ audienceAt: new Date(NOW.getTime() - 3 * 24 * HOUR) });
    expect(await runAudience(recent, fakeProvider())).toMatchObject({ gravadas: 0 });
    const old = memory({ audienceAt: new Date(NOW.getTime() - AUDIENCE_INTERVAL_MS - HOUR) });
    expect(await runAudience(old, fakeProvider())).toMatchObject({ gravadas: 1 });
    expect(await runAudience(recent, fakeProvider(), { force: true })).toMatchObject({ gravadas: 1 });
    const today = memory({ audienceAt: new Date(NOW.getTime() - 2 * HOUR) });
    expect(await runAudience(today, fakeProvider(), { force: true })).toMatchObject({ gravadas: 0 });
  });

  it('token recusado marca a conta e não grava nada', async () => {
    const accounts = accountsFor({ w1: account() });
    const refusal = new MetaRefusal('recusado (código 190)', 190, 'The session is invalid because the user logged out');
    const m = memory();
    const summary = await runAudienceJob({
      repo: m.repo,
      accounts,
      provider: fakeProvider({ lerPublico: vi.fn(async () => Promise.reject(refusal)) }),
      env: ENV,
      now: () => NOW
    });
    expect(summary).toMatchObject({ falhas: 1, gravadas: 0 });
    expect(accounts.markState).toHaveBeenCalledWith('w1', expect.any(String), 'revogada', expect.any(String));
    expect(m.audience).toHaveLength(0);
  });
});
