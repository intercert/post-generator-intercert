import { describe, expect, it, vi } from 'vitest';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { accountInsightsProvider, dayEndingAt, dayStartUnix, parseAgeGender, parseOnline } from '@/lib/publishing/instagram-account-insights';

const TOKEN = 'EAAa-token-de-teste-' + 'y'.repeat(40);
const ID = '17841400000000001';

type Handler = (url: URL) => { status?: number; body: unknown };

/** Meta simulada: cada pedido cai no `handler`, e os endereços chamados ficam em `urls`. */
function fakeMeta(handler: Handler) {
  const urls: URL[] = [];
  const fetchImpl = vi.fn(async (input: unknown) => {
    const url = new URL(String(input));
    urls.push(url);
    const { status = 200, body } = handler(url);
    return new Response(JSON.stringify(body), { status });
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, urls };
}

const refusal = (message: string, code = 100) => ({ status: 400, body: { error: { message, code } } });
const total = (name: string, value: number) => ({ name, total_value: { value } });

describe('datas da Meta', () => {
  it('o dia começa à meia-noite de São Paulo (UTC-3)', () => {
    expect(dayStartUnix('2026-12-15')).toBe(Date.UTC(2026, 11, 15, 3) / 1000);
  });

  it('o valor diário marcado com o fim do dia vale para o dia anterior', () => {
    expect(dayEndingAt('2026-12-16T08:00:00+0000')).toBe('2026-12-15');
    expect(dayEndingAt('lixo')).toBeNull();
  });
});

describe('números do dia', () => {
  it('pede as métricas do dia de uma vez e devolve nulo para a que a Meta não mandou (nunca zero)', async () => {
    const meta = fakeMeta(() => ({ body: { data: [total('reach', 321), total('profile_views', 0), total('accounts_engaged', 40)] } }));
    const reading = await accountInsightsProvider(meta.fetchImpl).lerDia(TOKEN, ID, '2026-12-15');
    expect(reading.valores).toMatchObject({ reach: 321, profileViews: 0, accountsEngaged: 40, views: null, totalInteractions: null, profileLinksTaps: null });
    expect(reading.recusadas).toEqual([]);
    expect(meta.urls).toHaveLength(1);
    const q = meta.urls[0].searchParams;
    expect(q.get('period')).toBe('day');
    expect(q.get('metric_type')).toBe('total_value');
    expect(Number(q.get('until')) - Number(q.get('since'))).toBe(86400);
    expect(q.get('metric')?.split(',')).toContain('profile_links_taps');
  });

  it('métrica recusada vira aviso e as demais são gravadas (E09-REQ-09)', async () => {
    const meta = fakeMeta((url) => {
      const metric = url.searchParams.get('metric') ?? '';
      if (metric.includes(',') || metric === 'views') return refusal('(#100) metric views is in development');
      return { body: { data: [total(metric, 7)] } };
    });
    const reading = await accountInsightsProvider(meta.fetchImpl).lerDia(TOKEN, ID, '2026-12-15');
    expect(reading.recusadas).toEqual(['views']);
    expect(reading.valores.reach).toBe(7);
    expect(reading.valores.views).toBeNull();
  });

  it('não pede de novo a métrica já recusada na rodada', async () => {
    const meta = fakeMeta((url) => ({ body: { data: [total(url.searchParams.get('metric') ?? '', 1)] } }));
    await accountInsightsProvider(meta.fetchImpl).lerDia(TOKEN, ID, '2026-12-15', new Set(['views']));
    expect(meta.urls[0].searchParams.get('metric')?.split(',')).not.toContain('views');
  });

  it('token recusado (190) sobe como erro e não é tratado como métrica recusada', async () => {
    const meta = fakeMeta(() => refusal('Error validating access token: Session has expired', 190));
    await expect(accountInsightsProvider(meta.fetchImpl).lerDia(TOKEN, ID, '2026-12-15')).rejects.toBeInstanceOf(MetaRefusal);
    expect(meta.urls).toHaveLength(1);
  });
});

describe('seguidores', () => {
  it('lê o total de seguidores do perfil', async () => {
    const meta = fakeMeta(() => ({ body: { followers_count: 4612, id: ID } }));
    await expect(accountInsightsProvider(meta.fetchImpl).lerSeguidores(TOKEN, ID)).resolves.toBe(4612);
    expect(meta.urls[0].searchParams.get('fields')).toBe('followers_count');
  });

  it('sem o campo, o total é nulo', async () => {
    const meta = fakeMeta(() => ({ body: { id: ID } }));
    await expect(accountInsightsProvider(meta.fetchImpl).lerSeguidores(TOKEN, ID)).resolves.toBeNull();
  });

  it('lê os seguidores novos por dia pela série diária', async () => {
    const meta = fakeMeta(() => ({
      body: { data: [{ name: 'follower_count', values: [{ value: 5, end_time: '2026-12-15T08:00:00+0000' }, { value: 0, end_time: '2026-12-16T08:00:00+0000' }] }] }
    }));
    await expect(accountInsightsProvider(meta.fetchImpl).lerNovosSeguidores(TOKEN, ID, '2026-12-14', '2026-12-15')).resolves.toEqual({ '2026-12-14': 5, '2026-12-15': 0 });
    expect(meta.urls[0].searchParams.get('metric_type')).toBe('time_series');
  });

  it('recusa uma janela de mais de 30 dias antes de falar com a Meta', async () => {
    const meta = fakeMeta(() => ({ body: {} }));
    await expect(accountInsightsProvider(meta.fetchImpl).lerNovosSeguidores(TOKEN, ID, '2026-10-01', '2026-12-15')).rejects.toThrow('30 dias');
    expect(meta.urls).toHaveLength(0);
  });
});

describe('público', () => {
  const demographics = (dims: string[], rows: Array<[string[], number]>) => ({
    data: [{ name: 'follower_demographics', total_value: { breakdowns: [{ dimension_keys: dims, results: rows.map(([dimension_values, value]) => ({ dimension_values, value })) }] } }]
  });

  it('lê idade e gênero, cidades, países e os horários online', async () => {
    const meta = fakeMeta((url) => {
      const q = url.searchParams;
      const metric = q.get('metric');
      if (metric === 'online_followers') return { body: { data: [{ name: 'online_followers', values: [{ value: { '19': 1200, '20': 1400, '99': 5 }, end_time: '2026-12-15T08:00:00+0000' }] }] } };
      if (q.get('breakdown') === 'age,gender') return { body: metric === 'follower_demographics' ? demographics(['age', 'gender'], [[['25-34', 'F'], 30], [['25-34', 'M'], 20]]) : { data: [] } };
      if (q.get('breakdown') === 'city') return { body: demographics(['city'], [[['Campinas, São Paulo'], 5], [['São Paulo, São Paulo'], 40]]) };
      return { body: demographics(['country'], [[['BR'], 90]]) };
    });
    const r = await accountInsightsProvider(meta.fetchImpl).lerPublico(TOKEN, ID);
    expect(r.ageGender).toEqual([{ age: '25-34', gender: 'F', value: 30 }, { age: '25-34', gender: 'M', value: 20 }]);
    expect(r.cities?.[0]).toEqual({ name: 'São Paulo, São Paulo', value: 40 });
    expect(r.countries).toEqual([{ name: 'BR', value: 90 }]);
    expect(r.online).toEqual([{ day: '2026-12-14', hours: { '19': 1200, '20': 1400 } }]);
    // o público engajado veio vazio: fica nulo, com aviso
    expect(r.engaged).toBeNull();
    expect(r.avisos.some((a) => a.includes('público engajado'))).toBe(true);
  });

  it('parte recusada pela Meta vira aviso e as outras seguem', async () => {
    const meta = fakeMeta((url) => (url.searchParams.get('breakdown') === 'city' ? refusal('(#100) not enough followers') : { body: { data: [] } }));
    const r = await accountInsightsProvider(meta.fetchImpl).lerPublico(TOKEN, ID);
    expect(r.cities).toBeNull();
    expect(r.avisos.some((a) => a.includes('cidades') && a.includes('(código 100)'))).toBe(true);
    expect(meta.urls.length).toBeGreaterThanOrEqual(5);
  });

  it('token recusado sobe como erro e nenhum aviso repete o token', async () => {
    const meta = fakeMeta(() => refusal(`Invalid OAuth access token ${TOKEN}`, 190));
    await expect(accountInsightsProvider(meta.fetchImpl).lerPublico(TOKEN, ID)).rejects.toSatisfy((e: MetaRefusal) => !JSON.stringify(e.message).includes(TOKEN));
  });

  it('descarta horas fora de 0 a 23 e valores que não são número', () => {
    const online = parseOnline([{ name: 'online_followers', values: [{ value: { '3': 10, '30': 5, '4': 'x' }, end_time: '2026-12-15T08:00:00+0000' }] }]);
    expect(online).toEqual([{ day: '2026-12-14', hours: { '3': 10 } }]);
    expect(parseAgeGender([], 'follower_demographics')).toBeNull();
  });
});
