import { describe, expect, it } from 'vitest';
import {
  ageBands,
  bucketSeries,
  buildAudience,
  buildOverview,
  compareAligned,
  dayRange,
  genderSplit,
  heatmapFrom,
  mainAgeRange,
  onlineSummary,
  sumKnown,
  weekdayIndex
} from '@/lib/account-view';
import { EMPTY_DAILY, type AudienceRow, type DailyRow, type OnlineDay } from '@/lib/publishing/account-insights-types';

const CONTA = { conectada: true, username: 'conta', estado: 'conectada', motivo: null };
const TODAY = '2026-12-16';

const row = (day: string, over: Partial<DailyRow> = {}): DailyRow => ({
  ...EMPTY_DAILY,
  day,
  collectedAt: new Date('2026-12-16T12:00:00Z'),
  provisional: false,
  followersCount: null,
  motivo: null,
  ...over
});

describe('séries', () => {
  it('soma só o que existe e devolve nulo quando não há nada', () => {
    expect(sumKnown([1, null, 2])).toBe(3);
    expect(sumKnown([null, null])).toBeNull();
    expect(sumKnown([0, 0])).toBe(0);
  });

  it('agrupa a série longa em no máximo 30 pontos e o dia sem dado não vira zero', () => {
    const long = Array.from({ length: 90 }, () => 2);
    const bucketed = bucketSeries(long, 30);
    expect(bucketed).toHaveLength(30);
    expect(bucketed[0]).toBe(6);
    expect(bucketSeries([1, null, null, null, 5, null], 3)).toEqual([1, 5]);
    expect(bucketSeries([null, null], 5)).toEqual([]);
  });

  it('a lista de dias termina no último e tem o tamanho pedido', () => {
    expect(dayRange('2026-12-15', 3)).toEqual(['2026-12-13', '2026-12-14', '2026-12-15']);
    expect(weekdayIndex('2026-12-14')).toBe(0); // segunda
    expect(weekdayIndex('2026-12-20')).toBe(6); // domingo
  });
});

describe('comparação com o período anterior', () => {
  it('compara dia a dia e mostra a variação em %', () => {
    expect(compareAligned([110, 120, 130], [100, 100, 100]).deltaPercent).toBeCloseTo(20);
    expect(compareAligned([50, 50, 50], [100, 100, 100]).deltaPercent).toBeCloseTo(-50);
  });

  it('um dia que faltou não conta como queda: só os pares com dado dos dois lados entram', () => {
    const r = compareAligned([100, null, 100, 100], [100, 100, 100, 100]);
    expect(r.pairs).toBe(3);
    expect(r.deltaPercent).toBe(0);
  });

  it('sem pares suficientes ou com anterior zerado não há variação', () => {
    expect(compareAligned([1, null, null, null], [1, 1, 1, 1]).deltaPercent).toBeNull();
    expect(compareAligned([5, 5, 5], [0, 0, 0]).deltaPercent).toBeNull();
    expect(compareAligned([5, 5, 5], [null, null, null]).deltaPercent).toBeNull();
  });
});

describe('visão geral', () => {
  const rows: DailyRow[] = [
    // período atual de 7 dias: 10 a 15/12... termina ontem (15/12)
    ...dayRange('2026-12-15', 7).map((d, i) => row(d, { reach: 200 + i * 10, totalInteractions: 20, profileLinksTaps: 2, newFollowers: 3 })),
    // período anterior: 03 a 09/12
    ...dayRange('2026-12-08', 7).map((d) => row(d, { reach: 100, totalInteractions: 10, profileLinksTaps: 4, newFollowers: 1 })),
    row('2026-12-15', { reach: 260, totalInteractions: 20, profileLinksTaps: 2, newFollowers: 3, followersCount: 4612, provisional: true, motivo: 'Sem dado de visualizações: a Meta recusou esses números.' })
  ];
  // a última linha de cada dia vale: a repetida de 15/12 tem a mesma data, então tira a mais velha
  const unique = [...new Map(rows.map((r) => [r.day, r])).values()];
  const o = buildOverview({ conta: CONTA, rows: unique, audience: null, period: '7d', today: TODAY });

  it('o período termina ontem e o anterior vem logo antes', () => {
    expect(o.ate).toBe('2026-12-15');
    expect(o.desde).toBe('2026-12-09');
    expect(o.anteriorDesde).toBe('2026-12-02');
    expect(o.anteriorAte).toBe('2026-12-08');
    expect(o.labels).toHaveLength(5);
    expect(o.labels[4]).toBe('15/12');
  });

  it('alcance, deltas e séries do período atual contra o anterior', () => {
    expect(o.reach.total).toBe(200 + 210 + 220 + 230 + 240 + 250 + 260);
    expect(o.reach.previousTotal).toBe(700);
    expect(o.reach.deltaPercent).toBeCloseTo(((1610 - 700) / 700) * 100);
    expect(o.reach.series).toHaveLength(7);
    expect(o.reach.previousSeries).toHaveLength(7);
    expect(o.interactions.deltaPercent).toBeCloseTo(100);
    expect(o.profileTaps.deltaPercent).toBeCloseTo(-50);
  });

  it('seguidores: total mais recente e ganhos somados no período', () => {
    expect(o.followers.total).toBe(4612);
    expect(o.followers.gained).toBe(21);
    expect(o.followers.series).toEqual([3, 6, 9, 12, 15, 18, 21]);
  });

  it('o que a Meta não devolveu fica "sem dado", nunca zero', () => {
    expect(o.views.total).toBeNull();
    expect(o.views.series).toEqual([]);
    expect(o.views.deltaPercent).toBeNull();
    expect(o.profileViews.daysWithData).toBe(0);
  });

  it('informa o último dia coletado, os provisórios e os avisos', () => {
    expect(o.coletadoEm).toBe('2026-12-16T12:00:00.000Z');
    expect(o.diasProvisorios).toBe(1);
    expect(o.avisos).toEqual(['Sem dado de visualizações: a Meta recusou esses números.']);
  });

  it('sem nenhuma linha, tudo é sem dado e a coleta é nula', () => {
    const empty = buildOverview({ conta: CONTA, rows: [], audience: null, period: '30d', today: TODAY });
    expect(empty.coletadoEm).toBeNull();
    expect(empty.reach.total).toBeNull();
    expect(empty.followers).toEqual({ total: null, gained: null, deltaPercent: null, series: [] });
    expect(empty.dias).toBe(30);
    expect(empty.topPosts).toBeNull();
  });

  it('deixa o bloco de posts pronto para receber a lista', () => {
    const top = [{ id: 'p1', title: 'Post', date: '12/12/2026', kind: 'Feed', value: 900, metric: 'alcance' as const }];
    expect(buildOverview({ conta: CONTA, rows: [], audience: null, period: '7d', today: TODAY, topPosts: top }).topPosts).toEqual(top);
  });

  it('período de 90 dias agrupa o gráfico em até 30 pontos', () => {
    const many = dayRange('2026-12-15', 180).map((d) => row(d, { reach: 10 }));
    const ninety = buildOverview({ conta: CONTA, rows: many, audience: null, period: '90d', today: TODAY });
    expect(ninety.reach.series).toHaveLength(30);
    expect(ninety.reach.total).toBe(900);
    expect(ninety.reach.deltaPercent).toBe(0);
  });
});

// ---------------------------------------------------------------- público e horários

/** Um dia de dados com a mesma quantidade em cada hora, mais um pico. */
const onlineDay = (day: string, base: number, peakHour?: number, peak = 0): OnlineDay => ({
  day,
  hours: Object.fromEntries(Array.from({ length: 24 }, (_, h) => [String(h), h === peakHour ? peak : base]))
});

describe('seguidores online', () => {
  it('acha as duas horas seguidas com mais gente e a média delas', () => {
    const s = onlineSummary([onlineDay('2026-12-10', 100, 19, 1000), onlineDay('2026-12-11', 100, 19, 1400)]);
    // 19h média 1200 + 20h média 100: melhor janela é 18h–20h ou 19h–21h? 18h(100)+19h(1200) = 1300 contra 19h+20h = 1300; fica a primeira
    expect(s?.best).toBe('18h às 20h');
    expect(s?.average).toBe(650);
    expect(s?.hours).toHaveLength(8);
    expect(s?.hours.find((h) => h.highlight === 'pop')?.label).toBe('18h');
  });

  it('sem dados não há resumo', () => {
    expect(onlineSummary(null)).toBeNull();
    expect(onlineSummary([])).toBeNull();
    expect(onlineSummary([onlineDay('2026-12-10', 0)])).toBeNull();
  });

  it('mapa de calor 7x8 com o pico (dia da semana e faixa de 3 horas)', () => {
    // 10/12/2026 é quinta; 17/12 também. Pico às 19h nas duas.
    const map = heatmapFrom([onlineDay('2026-12-10', 10, 19, 500), onlineDay('2026-12-17', 10, 19, 700), onlineDay('2026-12-11', 10)]);
    expect(map?.rows).toHaveLength(7);
    expect(map?.columns).toHaveLength(8);
    expect(map?.values.every((r) => r.length === 8)).toBe(true);
    expect(map?.peak).toMatchObject({ day: 'Qui', dayName: 'quinta', band: '18h' });
    // faixa das 18h: (10 + 600 + 10)/3 por hora cheia ≈ 207
    expect(map?.peak?.people).toBe(207);
    expect(map?.values[3][6]).toBe(4);
    // sexta tem dados baixos mas existe (nível mínimo 1), sábado não tem dado (0)
    expect(map?.values[4][0]).toBeGreaterThanOrEqual(1);
    expect(map?.values[5].every((v) => v === 0)).toBe(true);
  });

  it('sem dado não há mapa', () => {
    expect(heatmapFrom(null)).toBeNull();
    expect(heatmapFrom([onlineDay('2026-12-10', 0)])).toBeNull();
  });
});

describe('público', () => {
  const ageGender = [
    { age: '18-24', gender: 'M' as const, value: 5 },
    { age: '18-24', gender: 'F' as const, value: 5 },
    { age: '25-34', gender: 'M' as const, value: 20 },
    { age: '25-34', gender: 'F' as const, value: 30 },
    { age: '35-44', gender: 'F' as const, value: 20 },
    { age: '45-54', gender: 'U' as const, value: 20 }
  ];

  it('faixas de idade em ordem, com a parte de homens e mulheres no total', () => {
    const bands = ageBands(ageGender);
    expect(bands?.map((b) => b.band)).toEqual(['18–24', '25–34', '35–44', '45–54']);
    expect(bands?.[1]).toEqual({ band: '25–34', men: 20, women: 30, total: 50 });
    expect(genderSplit(ageGender)).toEqual({ menPct: 25, womenPct: 55 });
  });

  it('a faixa principal é o par de faixas vizinhas que mais pesa', () => {
    expect(mainAgeRange(ageBands(ageGender))).toBe('25 e 44 anos');
    expect(mainAgeRange(ageBands([{ age: '55-64', gender: 'F', value: 1 }, { age: '65+', gender: 'F', value: 9 }]))).toBe('55 anos ou mais');
    expect(mainAgeRange(null)).toBeNull();
  });

  it('sem dado de idade não há faixas', () => {
    expect(ageBands(null)).toBeNull();
    expect(ageBands([])).toBeNull();
    expect(genderSplit([{ age: '18-24', gender: 'F', value: 0 }])).toBeNull();
  });

  const audience = (over: Partial<AudienceRow> = {}): AudienceRow => ({
    collectedAt: new Date('2026-12-14T10:00:00Z'),
    motivo: null,
    followersCount: 4612,
    ageGender,
    cities: [{ name: 'Campinas, São Paulo', value: 10 }, { name: 'São Paulo, São Paulo', value: 30 }],
    countries: [{ name: 'BR', value: 95 }],
    engaged: null,
    online: [onlineDay('2026-12-10', 10, 19, 500)],
    ...over
  });

  it('monta cidades, país, mapa e a frase do pico', () => {
    const a = buildAudience(CONTA, audience());
    expect(a.seguidores).toBe(4612);
    expect(a.cidades).toEqual([{ name: 'São Paulo, São Paulo', share: 30 }, { name: 'Campinas, São Paulo', share: 10 }]);
    expect(a.paises?.[0]).toMatchObject({ code: 'BR', name: 'Brasil' });
    expect(a.picoTexto).toBe('quinta entre 18h e 21h');
    expect(a.mapa?.peak?.band).toBe('18h');
  });

  it('conta pequena: tudo vem sem dado e o motivo segue para a tela', () => {
    const a = buildAudience(CONTA, audience({ ageGender: null, cities: null, countries: null, online: null, followersCount: 80, motivo: 'A conta tem 80 seguidores. A Meta só entrega demografia com 100 ou mais.' }));
    expect(a.faixas).toBeNull();
    expect(a.cidades).toBeNull();
    expect(a.paises).toBeNull();
    expect(a.mapa).toBeNull();
    expect(a.picoTexto).toBeNull();
    expect(a.avisos[0]).toContain('80 seguidores');
  });

  it('sem leitura nenhuma, a coleta é nula', () => {
    expect(buildAudience(CONTA, null).coletadoEm).toBeNull();
  });
});
