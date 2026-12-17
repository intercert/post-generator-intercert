// Cálculos das telas Visão geral e Público a partir dos números reais da conta: período contra período anterior,
// séries para os gráficos, horário de pico e mapa de calor. Funções puras, sem imports de servidor: servem ao
// servidor (que monta a resposta) e aos testes. Nulo é "sem dado" e nunca vira zero.
import type { ActivityView } from './activity-view';
import type { AgeGenderCount, AudienceRow, DailyKey, DailyRow, NamedCount, OnlineDay } from './publishing/account-insights-types';

export type PeriodId = '7d' | '30d' | '90d';

export const PERIOD_DAYS: Record<PeriodId, number> = { '7d': 7, '30d': 30, '90d': 90 };

export function isPeriodId(value: unknown): value is PeriodId {
  return value === '7d' || value === '30d' || value === '90d';
}

/** No máximo tantos pontos num gráfico: a série de 90 dias é agrupada. */
export const MAX_CHART_POINTS = 30;

// ---------------------------------------------------------------- datas (YYYY-MM-DD)

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** "16/12" */
export function shortLabel(day: string): string {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

/** "16/12/2026" */
export function longLabel(day: string): string {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
}

/** Os `count` dias que terminam em `last`, do mais antigo ao mais novo. */
export function dayRange(last: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(last, i - (count - 1)));
}

// ---------------------------------------------------------------- séries

/** Soma dos valores que existem; nulo se nenhum existe. */
export function sumKnown(values: readonly (number | null)[]): number | null {
  const known = values.filter((v): v is number => v !== null);
  return known.length === 0 ? null : known.reduce((a, b) => a + b, 0);
}

/**
 * Agrupa a série em no máximo `maxPoints` pontos (soma de cada grupo). Dia sem dado não entra na soma, e grupo sem
 * nenhum dado com dado some do gráfico: o gráfico nunca desenha um zero que a Meta não mandou.
 */
export function bucketSeries(values: readonly (number | null)[], maxPoints: number): number[] {
  if (values.length === 0) return [];
  const size = Math.ceil(values.length / maxPoints);
  const out: number[] = [];
  for (let i = 0; i < values.length; i += size) {
    const sum = sumKnown(values.slice(i, i + size));
    if (sum !== null) out.push(sum);
  }
  return out;
}

/**
 * Variação percentual do período atual contra o anterior, dia a dia: só entram os pares em que os DOIS dias têm dado,
 * para um dia que faltou não parecer queda. Nulo se há poucos pares ou o anterior soma zero.
 */
export function compareAligned(current: readonly (number | null)[], previous: readonly (number | null)[]): { deltaPercent: number | null; pairs: number } {
  let cur = 0;
  let prev = 0;
  let pairs = 0;
  for (let i = 0; i < Math.min(current.length, previous.length); i++) {
    const a = current[i];
    const b = previous[i];
    if (a === null || b === null) continue;
    cur += a;
    prev += b;
    pairs++;
  }
  const needed = Math.min(3, current.length);
  if (pairs < needed || prev === 0) return { deltaPercent: null, pairs };
  return { deltaPercent: ((cur - prev) / prev) * 100, pairs };
}

export interface MetricBlock {
  /** Soma do período; nulo se a Meta não devolveu nenhum dia. */
  total: number | null;
  previousTotal: number | null;
  /** Variação contra o período anterior, em %. Nulo quando não dá para comparar. */
  deltaPercent: number | null;
  /** Dias do período atual com dado. */
  daysWithData: number;
  series: number[];
  previousSeries: number[];
}

function pick(rows: ReadonlyMap<string, DailyRow>, days: readonly string[], key: DailyKey): (number | null)[] {
  return days.map((d) => rows.get(d)?.[key] ?? null);
}

export function metricBlock(rows: ReadonlyMap<string, DailyRow>, days: readonly string[], previousDays: readonly string[], key: DailyKey): MetricBlock {
  const current = pick(rows, days, key);
  const previous = pick(rows, previousDays, key);
  return {
    total: sumKnown(current),
    previousTotal: sumKnown(previous),
    deltaPercent: compareAligned(current, previous).deltaPercent,
    daysWithData: current.filter((v) => v !== null).length,
    series: bucketSeries(current, MAX_CHART_POINTS),
    previousSeries: bucketSeries(previous, MAX_CHART_POINTS)
  };
}

// ---------------------------------------------------------------- seguidores online

/** Faixas de 3 horas do mapa de calor: 0h, 3h, ... 21h. */
export const BAND_LABELS = ['0h', '3h', '6h', '9h', '12h', '15h', '18h', '21h'] as const;
export const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;
export const WEEKDAY_NAMES = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'] as const;

/** 0 = segunda ... 6 = domingo, para um dia YYYY-MM-DD. */
export function weekdayIndex(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

/** Média de seguidores online em cada hora cheia (0 a 23), sobre os dias lidos. Hora sem nenhum dado fica em 0. */
export function hourlyAverage(online: readonly OnlineDay[]): number[] {
  const sums = new Array<number>(24).fill(0);
  const counts = new Array<number>(24).fill(0);
  for (const day of online) {
    for (const [hour, value] of Object.entries(day.hours)) {
      const h = Number(hour);
      if (Number.isInteger(h) && h >= 0 && h < 24) {
        sums[h] += value;
        counts[h]++;
      }
    }
  }
  return sums.map((s, h) => (counts[h] === 0 ? 0 : s / counts[h]));
}

export interface OnlineSummary {
  /** "19h às 21h": as duas horas seguidas com mais seguidores online. */
  best: string;
  /** Média de seguidores online nessas duas horas. */
  average: number;
  /** Barras do cartão: uma por faixa de 3 horas. */
  hours: { label: string; level: number; highlight: 'none' | 'brand' | 'pop' }[];
}

export function onlineSummary(online: readonly OnlineDay[] | null): OnlineSummary | null {
  if (!online || online.length === 0) return null;
  const avg = hourlyAverage(online);
  let bestStart = 0;
  let bestSum = -1;
  for (let h = 0; h < 23; h++) {
    const sum = avg[h] + avg[h + 1];
    if (sum > bestSum) {
      bestSum = sum;
      bestStart = h;
    }
  }
  if (bestSum <= 0) return null;
  const bands = BAND_LABELS.map((_, b) => (avg[b * 3] + avg[b * 3 + 1] + avg[b * 3 + 2]) / 3);
  const max = Math.max(...bands, 1);
  return {
    best: `${bestStart}h às ${bestStart + 2}h`,
    average: Math.round(bestSum / 2),
    hours: bands.map((v, b) => {
      const level = v / max;
      return { label: BAND_LABELS[b], level, highlight: level >= 0.999 ? 'pop' : level >= 0.7 ? 'brand' : 'none' };
    })
  };
}

export interface HeatmapData {
  rows: readonly string[];
  columns: readonly string[];
  /** Nível de 0 (sem dado ou ninguém) a 4 (pico), por dia da semana e faixa de horário. */
  values: number[][];
  peak: { day: string; dayName: string; band: string; people: number } | null;
}

/** Mapa de calor 7x8 (dia da semana x faixa de 3 horas): a média de seguidores online em cada célula. */
export function heatmapFrom(online: readonly OnlineDay[] | null): HeatmapData | null {
  if (!online || online.length === 0) return null;
  const sums = WEEKDAYS.map(() => new Array<number>(BAND_LABELS.length).fill(0));
  const counts = WEEKDAYS.map(() => new Array<number>(BAND_LABELS.length).fill(0));
  for (const day of online) {
    const w = weekdayIndex(day.day);
    for (const [hour, value] of Object.entries(day.hours)) {
      const h = Number(hour);
      if (!Number.isInteger(h) || h < 0 || h > 23) continue;
      sums[w][Math.floor(h / 3)] += value;
      counts[w][Math.floor(h / 3)]++;
    }
  }
  const means = sums.map((row, w) => row.map((s, b) => (counts[w][b] === 0 ? 0 : s / counts[w][b])));
  const max = Math.max(...means.flat());
  if (max <= 0) return null;
  let peak: HeatmapData['peak'] = null;
  let best = -1;
  for (let w = 0; w < means.length; w++) {
    for (let b = 0; b < means[w].length; b++) {
      // Em empate fica o primeiro encontrado
      if (means[w][b] > best) {
        best = means[w][b];
        peak = { day: WEEKDAYS[w], dayName: WEEKDAY_NAMES[w], band: BAND_LABELS[b], people: Math.round(best) };
      }
    }
  }
  const values = means.map((row) => row.map((v) => (v <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((v / max) * 4)))))); 
  return { rows: WEEKDAYS, columns: BAND_LABELS, values, peak };
}

// ---------------------------------------------------------------- visão geral

/** Aviso gravado na coleta quando o token não tem a permissão de insights; a tela o reconhece por este trecho. */
export const INSIGHTS_PERMISSION_MARK = 'instagram_manage_insights';
export const INSIGHTS_PERMISSION_WARNING = `Falta a permissão ${INSIGHTS_PERMISSION_MARK} no token: alcance, visualizações, seguidores novos e público ficam sem dado até um token com ela ser colado em Instagram.`;

export interface OverviewResponse {
  /** A conta está conectada e utilizável? Quando não, a tela mostra o aviso e não os números. */
  conta: { conectada: boolean; username: string | null; estado: string | null; motivo: string | null };
  periodo: PeriodId;
  dias: number;
  /** YYYY-MM-DD */
  desde: string;
  ate: string;
  anteriorDesde: string;
  anteriorAte: string;
  /** Quando a Meta foi consultada pela última vez (ISO), ou nulo se nunca. */
  coletadoEm: string | null;
  /** Dias do período atual que ainda são provisórios (a Meta pode ajustar). */
  diasProvisorios: number;
  /** Algum dia deste período tem aviso de métrica recusada. */
  avisos: string[];
  reach: MetricBlock;
  views: MetricBlock;
  profileViews: MetricBlock;
  accountsEngaged: MetricBlock;
  interactions: MetricBlock;
  profileTaps: MetricBlock;
  followers: {
    /** Total mais recente conhecido. */
    total: number | null;
    /** Seguidores novos somados no período; nulo se a Meta não devolveu nenhum dia. */
    gained: number | null;
    deltaPercent: number | null;
    /** Seguidores novos por dia, acumulados, para o gráfico. */
    series: number[];
  };
  /** Rótulos do eixo do gráfico (5 datas do período). */
  labels: string[];
  online: OnlineSummary | null;
  /** Os posts de maior destaque (por alcance; sem alcance, por curtidas e comentários). Nulo: a tela esconde o bloco. */
  topPosts: TopPostView[] | null;
  /** Publicações, curtidas, comentários e melhores horários, calculados dos posts listados; nulo sem a lista de posts. */
  atividade: ActivityView | null;
  /** O token não tem a permissão de insights: alcance, visualizações e público ficam sem dado. */
  faltaPermissao: boolean;
}

export interface TopPostView {
  id: string;
  title: string;
  /** "12/12/2026" */
  date: string;
  kind: string;
  /** O número do destaque: o alcance, ou as curtidas mais comentários quando não há alcance coletado. */
  value: number;
  metric: 'alcance' | 'interações';
}

export interface OverviewInput {
  conta: OverviewResponse['conta'];
  rows: readonly DailyRow[];
  audience: AudienceRow | null;
  period: PeriodId;
  /** Hoje (YYYY-MM-DD, fuso de São Paulo). O período termina ontem. */
  today: string;
  topPosts?: TopPostView[] | null;
  atividade?: ActivityView | null;
}

export function buildOverview({ conta, rows, audience, period, today, topPosts = null, atividade = null }: OverviewInput): OverviewResponse {
  const count = PERIOD_DAYS[period];
  const last = addDays(today, -1);
  const days = dayRange(last, count);
  const previousDays = dayRange(addDays(last, -count), count);
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const block = (key: DailyKey) => metricBlock(byDay, days, previousDays, key);

  const gainedByDay = pick(byDay, days, 'newFollowers');
  const previousGained = pick(byDay, previousDays, 'newFollowers');
  let running = 0;
  const cumulative = gainedByDay.flatMap((v) => (v === null ? [] : [(running += v)]));
  const withFollowers = [...rows].filter((r) => r.followersCount !== null).sort((a, b) => b.day.localeCompare(a.day));

  const current = days.map((d) => byDay.get(d)).filter((r): r is DailyRow => Boolean(r));
  const collected = rows.reduce<Date | null>((latest, r) => (!latest || r.collectedAt > latest ? r.collectedAt : latest), null);
  const avisos = [...new Set(current.map((r) => r.motivo).filter((m): m is string => Boolean(m)))];

  return {
    conta,
    periodo: period,
    dias: count,
    desde: days[0],
    ate: last,
    anteriorDesde: previousDays[0],
    anteriorAte: previousDays[previousDays.length - 1],
    coletadoEm: collected ? collected.toISOString() : null,
    diasProvisorios: current.filter((r) => r.provisional).length,
    avisos,
    reach: block('reach'),
    views: block('views'),
    profileViews: block('profileViews'),
    accountsEngaged: block('accountsEngaged'),
    interactions: block('totalInteractions'),
    profileTaps: block('profileLinksTaps'),
    followers: {
      total: withFollowers[0]?.followersCount ?? null,
      gained: sumKnown(gainedByDay),
      deltaPercent: compareAligned(gainedByDay, previousGained).deltaPercent,
      series: cumulative
    },
    labels: [0, 1, 2, 3, 4].map((i) => shortLabel(days[Math.round((i * (count - 1)) / 4)])),
    online: onlineSummary(audience?.online ?? null),
    topPosts,
    atividade,
    faltaPermissao: rows.some((r) => r.motivo?.includes(INSIGHTS_PERMISSION_MARK) ?? false)
  };
}

// ---------------------------------------------------------------- público

export const AGE_ORDER = ['13-17', '18-24', '25-34', '35-44', '45-54', '55-64', '65+'] as const;

export interface AgeBandView {
  band: string;
  /** Parte do total de seguidores, em %, com uma casa. */
  men: number;
  women: number;
  total: number;
}

export interface AudienceResponse {
  conta: OverviewResponse['conta'];
  /** Quando a Meta foi consultada pela última vez (ISO), ou nulo se nunca. */
  coletadoEm: string | null;
  seguidores: number | null;
  /** Por que parte do público veio sem dado (conta pequena, Meta recusou, atraso de 48 h). */
  avisos: string[];
  faixas: AgeBandView[] | null;
  genero: { menPct: number; womenPct: number } | null;
  /** "25 e 44 anos": as duas faixas vizinhas com mais seguidores. */
  faixaPrincipal: string | null;
  cidades: { name: string; share: number }[] | null;
  paises: { code: string; name: string; share: number }[] | null;
  mapa: HeatmapData | null;
  /** O horário de pico na forma "quinta entre 19h e 21h". */
  picoTexto: string | null;
}

const pct = (value: number, total: number) => (total > 0 ? Math.round((value / total) * 1000) / 10 : 0);

export function ageBands(counts: readonly AgeGenderCount[] | null): AgeBandView[] | null {
  if (!counts || counts.length === 0) return null;
  const total = counts.reduce((s, c) => s + c.value, 0);
  if (total <= 0) return null;
  const ordered = [...new Set([...AGE_ORDER.filter((a) => counts.some((c) => c.age === a)), ...counts.map((c) => c.age)])];
  return ordered.map((band) => {
    const men = counts.filter((c) => c.age === band && c.gender === 'M').reduce((s, c) => s + c.value, 0);
    const women = counts.filter((c) => c.age === band && c.gender === 'F').reduce((s, c) => s + c.value, 0);
    const all = counts.filter((c) => c.age === band).reduce((s, c) => s + c.value, 0);
    return { band: band.replace('-', '–'), men: pct(men, total), women: pct(women, total), total: pct(all, total) };
  });
}

/** "25 e 44 anos" ou "55 anos ou mais": o par de faixas vizinhas que mais pesa. */
export function mainAgeRange(bands: readonly AgeBandView[] | null): string | null {
  if (!bands || bands.length === 0) return null;
  if (bands.length === 1) return rangeText(bands[0].band, bands[0].band);
  let best = 0;
  let bestSum = -1;
  for (let i = 0; i < bands.length - 1; i++) {
    const sum = bands[i].total + bands[i + 1].total;
    if (sum > bestSum) {
      bestSum = sum;
      best = i;
    }
  }
  return rangeText(bands[best].band, bands[best + 1].band);
}

function rangeText(first: string, last: string): string {
  const start = first.split('–')[0].replace('+', '');
  if (last.endsWith('+')) return `${start} anos ou mais`;
  return `${start} e ${last.split('–')[1] ?? start} anos`;
}

/** Nome do país em português a partir do código da Meta ("BR" vira "Brasil"). */
export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(['pt-BR'], { type: 'region' }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function genderSplit(counts: readonly AgeGenderCount[] | null): { menPct: number; womenPct: number } | null {
  if (!counts || counts.length === 0) return null;
  const total = counts.reduce((s, c) => s + c.value, 0);
  if (total <= 0) return null;
  const men = counts.filter((c) => c.gender === 'M').reduce((s, c) => s + c.value, 0);
  const women = counts.filter((c) => c.gender === 'F').reduce((s, c) => s + c.value, 0);
  return { menPct: Math.round((men / total) * 100), womenPct: Math.round((women / total) * 100) };
}

/** Parte de cada item no total de seguidores com demografia (a Meta devolve só os 45 maiores). */
export function shares(list: readonly NamedCount[] | null, base: number | null, top: number): { name: string; share: number }[] | null {
  if (!list || list.length === 0) return null;
  const total = base && base > 0 ? base : list.reduce((s, c) => s + c.value, 0);
  return [...list]
    .sort((a, b) => b.value - a.value)
    .slice(0, top)
    .map((c) => ({ name: c.name, share: pct(c.value, total) }));
}

function countryShares(list: readonly NamedCount[] | null, base: number | null): AudienceResponse['paises'] {
  if (!list || list.length === 0) return null;
  const total = base && base > 0 ? base : list.reduce((s, c) => s + c.value, 0);
  return [...list]
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map((c) => ({ code: c.name, name: countryName(c.name), share: pct(c.value, total) }));
}

export function buildAudience(conta: OverviewResponse['conta'], audience: AudienceRow | null): AudienceResponse {
  if (!audience) {
    return { conta, coletadoEm: null, seguidores: null, avisos: [], faixas: null, genero: null, faixaPrincipal: null, cidades: null, paises: null, mapa: null, picoTexto: null };
  }
  const faixas = ageBands(audience.ageGender);
  const base = audience.ageGender ? audience.ageGender.reduce((s, c) => s + c.value, 0) : null;
  const mapa = heatmapFrom(audience.online);
  const peakEnd = mapa?.peak ? Number(mapa.peak.band.replace('h', '')) + 3 : 0;
  return {
    conta,
    coletadoEm: audience.collectedAt.toISOString(),
    seguidores: audience.followersCount,
    avisos: audience.motivo ? [audience.motivo] : [],
    faixas,
    genero: genderSplit(audience.ageGender),
    faixaPrincipal: mainAgeRange(faixas),
    cidades: shares(audience.cities, base, 5),
    paises: countryShares(audience.countries, base),
    mapa,
    picoTexto: mapa?.peak ? `${mapa.peak.dayName} entre ${mapa.peak.band} e ${peakEnd}h` : null
  };
}
