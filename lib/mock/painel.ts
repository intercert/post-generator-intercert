// Dados de exemplo das telas do painel (Visão geral, Posts, Stories, Público e Relatórios).
// São de mentira e determinísticos (sem Date.now nem Math.random), para a tela renderizar igual no servidor e no
// navegador. Quando a coleta real da Meta existir (épicos 9, 10 e 14), cada tela troca esta fonte pela real e o
// formato destes tipos já serve de contrato.

import { formatCompact, formatDelta, formatInt } from '../format-number';

/** Data de "hoje" nos exemplos. Fixa de propósito. */
export const MOCK_TODAY = '2026-12-16';

// ---------- utilitários ----------

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Série que vai de `start` a `end` com oscilação, sempre igual para a mesma semente. */
export function trendSeries(length: number, start: number, end: number, wobble: number, seed: number): number[] {
  const next = rng(seed);
  return Array.from({ length }, (_, i) => {
    const t = length === 1 ? 1 : i / (length - 1);
    const base = start + (end - start) * t;
    return Math.max(0, Math.round(base + (next() - 0.5) * 2 * wobble * Math.max(start, end)));
  });
}

/** "16/12" para a data ISO deslocada em `daysBack` dias. */
export function dayLabel(daysBack: number, end = MOCK_TODAY): string {
  const [y, m, d] = end.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d - daysBack));
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

// ---------- Visão geral ----------

export type PeriodId = '7d' | '30d' | '90d';

export const PERIODS: readonly { id: PeriodId; label: string; days: number }[] = [
  { id: '7d', label: '7 dias', days: 7 },
  { id: '30d', label: '30 dias', days: 30 },
  { id: '90d', label: '90 dias', days: 90 }
];

export interface Kpi {
  id: string;
  label: string;
  value: string;
  /** Texto à direita do rótulo: "+8%", "+96 no período". */
  note: string;
  tone: 'up' | 'down' | 'neutral';
  series: number[];
}

export interface OverviewData {
  period: PeriodId;
  followersGained: number;
  topKind: string;
  compareText: string;
  peak: string;
  reach: { value: string; delta: string; tone: 'up' | 'down'; series: number[]; previous: number[]; labels: string[] };
  kpis: Kpi[];
  online: { best: string; average: number; hours: { label: string; level: number; highlight: 'none' | 'brand' | 'pop' }[] };
}

const OVERVIEW_BY_PERIOD: Record<PeriodId, { reach: number; reachDelta: number; interactions: number; interactionsDelta: number; followers: number; followersTotal: number; taps: number; tapsDelta: number; compare: string }> = {
  '7d': { reach: 11400, reachDelta: 6, interactions: 910, interactionsDelta: 3, followers: 21, followersTotal: 4612, taps: 48, tapsDelta: -2, compare: 'Comparando com os 7 dias antes (02/12 a 08/12/2026)' },
  '30d': { reach: 48200, reachDelta: 12, interactions: 3940, interactionsDelta: 8, followers: 96, followersTotal: 4612, taps: 212, tapsDelta: -4, compare: 'Comparando com os 30 dias antes (17/10 a 15/11/2026)' },
  '90d': { reach: 138600, reachDelta: 18, interactions: 11480, interactionsDelta: 14, followers: 241, followersTotal: 4612, taps: 640, tapsDelta: 5, compare: 'Comparando com os 90 dias antes (18/06 a 16/09/2026)' }
};

const ONLINE_HOURS: OverviewData['online']['hours'] = [
  { label: '9h', level: 0.25, highlight: 'none' },
  { label: '12h', level: 0.42, highlight: 'none' },
  { label: '15h', level: 0.52, highlight: 'none' },
  { label: '18h', level: 0.68, highlight: 'brand' },
  { label: '19h', level: 1, highlight: 'pop' },
  { label: '21h', level: 0.8, highlight: 'pop' },
  { label: '23h', level: 0.34, highlight: 'none' }
];

export function overviewFor(period: PeriodId): OverviewData {
  const p = OVERVIEW_BY_PERIOD[period];
  const days = PERIODS.find((x) => x.id === period)?.days ?? 30;
  const points = Math.min(days, 30);
  const seed = days * 7;
  const series = trendSeries(points, 100, 100 * (1 + p.reachDelta / 100 + 0.45), 0.035, seed);
  const previous = trendSeries(points, 90, 118, 0.03, seed + 3);
  const labels = [0, 1, 2, 3, 4].map((i) => dayLabel(Math.round(((4 - i) * (points - 1)) / 4)));
  return {
    period,
    followersGained: p.followers,
    topKind: 'reels',
    compareText: p.compare,
    peak: 'Picos às terças e quintas às 19h',
    reach: { value: formatCompact(p.reach), delta: formatDelta(p.reachDelta), tone: p.reachDelta >= 0 ? 'up' : 'down', series, previous, labels },
    kpis: [
      { id: 'interacoes', label: 'Interações', value: formatInt(p.interactions), note: formatDelta(p.interactionsDelta), tone: p.interactionsDelta >= 0 ? 'up' : 'down', series: trendSeries(7, 60, 100, 0.06, seed + 11) },
      { id: 'seguidores', label: 'Seguidores', value: formatInt(p.followersTotal), note: `+${p.followers} no período`, tone: 'neutral', series: trendSeries(7, 20, 100, 0.03, seed + 13) },
      { id: 'toques', label: 'Toques no perfil', value: formatInt(p.taps), note: formatDelta(p.tapsDelta), tone: p.tapsDelta >= 0 ? 'up' : 'down', series: p.tapsDelta >= 0 ? trendSeries(7, 40, 90, 0.06, seed + 17) : trendSeries(7, 90, 40, 0.08, seed + 17) }
    ],
    online: { best: '19h às 21h', average: 1240, hours: ONLINE_HOURS }
  };
}

// ---------- Posts ----------

export type PostKind = 'reel' | 'feed' | 'carrossel';

export const POST_KIND_LABELS: Record<PostKind, string> = { reel: 'Reel', feed: 'Feed', carrossel: 'Carrossel' };

export interface MockPost {
  id: string;
  kind: PostKind;
  title: string;
  /** "12/12/2026". */
  date: string;
  /** "19h". */
  hour: string;
  origin: 'painel' | 'instagram';
  status: 'publicado' | 'agendado';
  /** 1 a 6: qual degradê de azul, violeta ou verde-escuro a miniatura usa. */
  tone: 1 | 2 | 3 | 4 | 5 | 6;
  reach: number;
  views: number;
  interactions: number;
  likes: number;
  saves: number;
  /** Só de reel: "19s". */
  watchTime: string | null;
  /** Só de reel: porcentagem de quem sai nos primeiros segundos. */
  skipRate: number | null;
  /** Alcance acumulado nos 7 primeiros dias. */
  evolution: number[];
}

interface PostSeed {
  kind: PostKind;
  title: string;
  date: string;
  hour: string;
  origin: 'painel' | 'instagram';
  reach: number;
  interactions: number;
  watchTime?: string;
  skipRate?: number;
}

const PUBLISHED_SEEDS: PostSeed[] = [
  { kind: 'reel', title: 'e-CPF na hora: 3 passos', date: '12/12/2026', hour: '19h', origin: 'painel', reach: 14800, interactions: 1284, watchTime: '19s', skipRate: 38 },
  { kind: 'reel', title: 'Certificado A1 vs A3', date: '08/12/2026', hour: '19h', origin: 'painel', reach: 11300, interactions: 892, watchTime: '16s', skipRate: 41 },
  { kind: 'carrossel', title: '5 erros na emissão', date: '06/12/2026', hour: '12h', origin: 'painel', reach: 8400, interactions: 740 },
  { kind: 'feed', title: 'Horário de Natal 2026', date: '04/12/2026', hour: '18h', origin: 'painel', reach: 7600, interactions: 418 },
  { kind: 'feed', title: 'Checklist MEI 2027', date: '29/11/2026', hour: '19h', origin: 'painel', reach: 5900, interactions: 386 },
  { kind: 'reel', title: 'Renove o e-CNPJ sem fila', date: '27/11/2026', hour: '19h', origin: 'painel', reach: 5200, interactions: 361, watchTime: '14s', skipRate: 44 },
  { kind: 'reel', title: 'Validação por vídeo, por dentro', date: '25/11/2026', hour: '21h', origin: 'instagram', reach: 4700, interactions: 330, watchTime: '17s', skipRate: 39 },
  { kind: 'carrossel', title: 'O que é o Bird ID?', date: '23/11/2026', hour: '12h', origin: 'painel', reach: 3900, interactions: 290 },
  { kind: 'feed', title: 'Dia do Contador', date: '22/11/2026', hour: '9h', origin: 'painel', reach: 3400, interactions: 251 },
  { kind: 'carrossel', title: 'Segurança do seu token', date: '21/11/2026', hour: '18h', origin: 'painel', reach: 3100, interactions: 233 },
  { kind: 'reel', title: 'Seu certificado vence amanhã?', date: '20/11/2026', hour: '19h', origin: 'painel', reach: 2900, interactions: 205, watchTime: '12s', skipRate: 47 },
  { kind: 'feed', title: 'Atendimento no feriado', date: '19/11/2026', hour: '15h', origin: 'instagram', reach: 2600, interactions: 172 },
  { kind: 'feed', title: 'Nota fiscal em 3 cliques', date: '18/11/2026', hour: '12h', origin: 'painel', reach: 2400, interactions: 160 },
  { kind: 'carrossel', title: 'Guia: certificado para MEI', date: '17/11/2026', hour: '19h', origin: 'painel', reach: 2300, interactions: 190 },
  { kind: 'reel', title: 'Pergunta do cliente', date: '16/11/2026', hour: '21h', origin: 'instagram', reach: 2100, interactions: 150, watchTime: '11s', skipRate: 50 },
  { kind: 'feed', title: 'Novidade no portal', date: '15/11/2026', hour: '9h', origin: 'painel', reach: 1900, interactions: 120 },
  { kind: 'feed', title: 'Obrigado por 4.500', date: '13/11/2026', hour: '18h', origin: 'painel', reach: 1700, interactions: 140 },
  { kind: 'reel', title: 'Dia a dia da emissão', date: '12/11/2026', hour: '19h', origin: 'instagram', reach: 1500, interactions: 98, watchTime: '10s', skipRate: 52 }
];

const SCHEDULED_SEEDS: { kind: PostKind; title: string; date: string; hour: string }[] = [
  { kind: 'carrossel', title: 'Nota fiscal sem erro', date: '18/12/2026', hour: '19h' },
  { kind: 'reel', title: 'Natal na Intercert', date: '22/12/2026', hour: '19h' }
];

function buildPost(seed: PostSeed, index: number): MockPost {
  const evolution = (() => {
    const base = trendSeries(7, 0.35, 1, 0.04, 200 + index).map((v) => v / 1);
    const max = Math.max(...base, 1);
    return base.map((v) => Math.round((v / max) * seed.reach));
  })();
  return {
    id: `p${index + 1}`,
    kind: seed.kind,
    title: seed.title,
    date: seed.date,
    hour: seed.hour,
    origin: seed.origin,
    status: 'publicado',
    tone: ((index % 4) + 1) as MockPost['tone'],
    reach: seed.reach,
    views: Math.round(seed.reach * 1.23),
    interactions: seed.interactions,
    likes: Math.round(seed.interactions * 0.73),
    saves: Math.round(seed.interactions * 0.27),
    watchTime: seed.watchTime ?? null,
    skipRate: seed.skipRate ?? null,
    evolution
  };
}

export const MOCK_POSTS: readonly MockPost[] = [
  ...PUBLISHED_SEEDS.map(buildPost),
  ...SCHEDULED_SEEDS.map(
    (s, i): MockPost => ({
      id: `s${i + 1}`,
      kind: s.kind,
      title: s.title,
      date: s.date,
      hour: s.hour,
      origin: 'painel',
      status: 'agendado',
      tone: 5,
      reach: 0,
      views: 0,
      interactions: 0,
      likes: 0,
      saves: 0,
      watchTime: null,
      skipRate: null,
      evolution: []
    })
  )
];

export function publishedPosts(posts: readonly MockPost[] = MOCK_POSTS): MockPost[] {
  return posts.filter((p) => p.status === 'publicado');
}

/** Parte do alcance total que veio de um tipo de post, de 0 a 100. */
export function reachShare(kind: PostKind, posts: readonly MockPost[] = MOCK_POSTS): number {
  const published = publishedPosts(posts);
  const total = published.reduce((sum, p) => sum + p.reach, 0);
  if (total === 0) return 0;
  const part = published.filter((p) => p.kind === kind).reduce((sum, p) => sum + p.reach, 0);
  return Math.round((part / total) * 100);
}

export type PostSort = 'alcance' | 'interacoes' | 'recentes';

export const POST_SORT_LABELS: Record<PostSort, string> = { alcance: 'Maior alcance', interacoes: 'Mais interações', recentes: 'Mais recentes' };

function dateKey(d: string): string {
  const [dd, mm, yy] = d.split('/');
  return `${yy}${mm}${dd}`;
}

export type PostFilter = 'todos' | PostKind | 'painel';

export function filterAndSortPosts(posts: readonly MockPost[], filter: PostFilter, sort: PostSort): MockPost[] {
  const filtered = posts.filter((p) => (filter === 'todos' ? true : filter === 'painel' ? p.origin === 'painel' : p.kind === filter));
  const published = filtered.filter((p) => p.status === 'publicado');
  const scheduled = filtered.filter((p) => p.status === 'agendado');
  const sorted = [...published].sort((a, b) => {
    if (sort === 'alcance') return b.reach - a.reach;
    if (sort === 'interacoes') return b.interactions - a.interactions;
    return dateKey(b.date).localeCompare(dateKey(a.date));
  });
  // Agendados vão por último: ainda não têm número para ordenar.
  return [...sorted, ...scheduled.sort((a, b) => dateKey(a.date).localeCompare(dateKey(b.date)))];
}

export function topPostsByReach(count: number, posts: readonly MockPost[] = MOCK_POSTS): MockPost[] {
  return [...publishedPosts(posts)].sort((a, b) => b.reach - a.reach).slice(0, count);
}

// ---------- Stories ----------

export interface MockStory {
  id: string;
  title: string;
  date: string;
  reach: number;
  /** Toques para avançar para o próximo quadro. */
  taps: number;
  exits: number;
  replies: number;
  /** Quem ainda via o story em cada quadro, de 0 a 100. */
  retention: number[];
  tone: 1 | 2 | 3 | 4 | 5 | 6;
}

export const MOCK_STORIES: readonly MockStory[] = [
  { id: 'st1', title: 'Enquete: qual certificado?', date: '15/12/2026', reach: 2180, taps: 1620, exits: 190, replies: 34, retention: [100, 88, 74, 61], tone: 1 },
  { id: 'st2', title: 'Aviso: horário de Natal', date: '14/12/2026', reach: 1960, taps: 1410, exits: 240, replies: 12, retention: [100, 82, 69], tone: 3 },
  { id: 'st3', title: 'Bastidores da validação', date: '12/12/2026', reach: 1840, taps: 1380, exits: 150, replies: 21, retention: [100, 91, 80, 72, 64], tone: 2 },
  { id: 'st4', title: 'Pergunta: dúvidas do e-CPF', date: '10/12/2026', reach: 1710, taps: 1190, exits: 260, replies: 47, retention: [100, 79, 63], tone: 4 },
  { id: 'st5', title: 'Dica rápida: token seguro', date: '08/12/2026', reach: 1590, taps: 1120, exits: 205, replies: 9, retention: [100, 85, 71, 60], tone: 5 },
  { id: 'st6', title: 'Cliente conta: renovação online', date: '05/12/2026', reach: 1480, taps: 1010, exits: 230, replies: 16, retention: [100, 77, 58], tone: 6 }
];

export interface StoriesSummary {
  count: number;
  reachAverage: number;
  exitRate: number;
  replies: number;
  bestTitle: string;
}

export function storiesSummary(stories: readonly MockStory[] = MOCK_STORIES): StoriesSummary {
  if (stories.length === 0) return { count: 0, reachAverage: 0, exitRate: 0, replies: 0, bestTitle: '' };
  const reach = stories.reduce((s, x) => s + x.reach, 0);
  const exits = stories.reduce((s, x) => s + x.exits, 0);
  const best = [...stories].sort((a, b) => b.replies - a.replies)[0];
  return {
    count: stories.length,
    reachAverage: Math.round(reach / stories.length),
    exitRate: Math.round((exits / reach) * 100),
    replies: stories.reduce((s, x) => s + x.replies, 0),
    bestTitle: best.title
  };
}

// ---------- Público ----------

export interface AgeBand {
  band: string;
  men: number;
  women: number;
}

export const AGE_BANDS: readonly AgeBand[] = [
  { band: '18–24', men: 12, women: 9 },
  { band: '25–34', men: 24, women: 19 },
  { band: '35–44', men: 14, women: 12 },
  { band: '45–54', men: 4, women: 4 },
  { band: '55+', men: 1, women: 1 }
];

export const CITIES: readonly { name: string; share: number }[] = [
  { name: 'São Paulo, SP', share: 34.1 },
  { name: 'Campinas, SP', share: 16.4 },
  { name: 'Belo Horizonte, MG', share: 11.2 },
  { name: 'Rio de Janeiro, RJ', share: 8.5 },
  { name: 'Curitiba, PR', share: 6.1 }
];

export const HEATMAP_HOURS = ['6h', '9h', '12h', '15h', '18h', '19h', '21h', '23h'] as const;
export const HEATMAP_DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] as const;

/** Nível de 0 (quase ninguém) a 4 (pico), por dia da semana e faixa de horário. */
export const HEATMAP: readonly (readonly number[])[] = [
  [0, 1, 2, 2, 3, 3, 2, 0],
  [0, 1, 2, 2, 3, 3, 3, 0],
  [0, 1, 2, 2, 3, 3, 2, 0],
  [0, 2, 2, 3, 3, 4, 3, 1],
  [0, 1, 2, 2, 2, 3, 2, 0],
  [0, 0, 1, 2, 2, 1, 0, 0],
  [0, 0, 0, 1, 2, 2, 2, 0]
];

export function heatmapPeak(): { day: string; hour: string } {
  let best = { day: HEATMAP_DAYS[0] as string, hour: HEATMAP_HOURS[0] as string, level: -1 };
  HEATMAP.forEach((row, d) => row.forEach((level, h) => {
    // Em empate fica o primeiro encontrado; os dados de exemplo têm um pico único (quinta às 19h, como no desenho).
    if (level > best.level) best = { day: HEATMAP_DAYS[d], hour: HEATMAP_HOURS[h], level };
  }));
  return { day: best.day, hour: best.hour };
}

export function ageSummary(): { range: string; womenPct: number; menPct: number } {
  const men = AGE_BANDS.reduce((s, b) => s + b.men, 0);
  const women = AGE_BANDS.reduce((s, b) => s + b.women, 0);
  const total = men + women;
  return { range: '25 e 44 anos', menPct: Math.round((men / total) * 100), womenPct: Math.round((women / total) * 100) };
}

// ---------- Relatórios ----------

export interface MockReport {
  id: string;
  title: string;
  period: string;
  kind: 'Mensal' | 'Semanal' | 'Campanha';
  status: 'pronto' | 'agendado' | 'gerando';
  /** Quando o próximo sai, para os agendados. */
  nextRun: string | null;
  highlights: { label: string; value: string }[];
}

export const MOCK_REPORTS: readonly MockReport[] = [
  { id: 'r1', title: 'Resultado de novembro', period: '01/11 a 30/11/2026', kind: 'Mensal', status: 'pronto', nextRun: null, highlights: [{ label: 'Alcance', value: '41,6 mil' }, { label: 'Interações', value: '3.410' }, { label: 'Novos seguidores', value: '+82' }] },
  { id: 'r2', title: 'Campanha Natal 2026', period: '01/12 a 25/12/2026', kind: 'Campanha', status: 'gerando', nextRun: null, highlights: [{ label: 'Posts', value: '9' }, { label: 'Alcance até agora', value: '27,9 mil' }, { label: 'Melhor post', value: 'e-CPF na hora' }] },
  { id: 'r3', title: 'Resumo da semana', period: 'Toda segunda-feira, 8h', kind: 'Semanal', status: 'agendado', nextRun: '21/12/2026 às 8h', highlights: [{ label: 'Alcance', value: '11,4 mil' }, { label: 'Interações', value: '910' }, { label: 'Novos seguidores', value: '+21' }] },
  { id: 'r4', title: 'Resultado de outubro', period: '01/10 a 31/10/2026', kind: 'Mensal', status: 'pronto', nextRun: null, highlights: [{ label: 'Alcance', value: '36,2 mil' }, { label: 'Interações', value: '2.980' }, { label: 'Novos seguidores', value: '+64' }] }
];

/** CSV de um relatório, com ponto e vírgula e vírgula decimal, que é o que o Excel em português abre sem reclamar. */
export function reportToCsv(report: MockReport): string {
  const rows = [['Relatório', report.title], ['Período', report.period], ['Tipo', report.kind], [], ['Indicador', 'Valor'], ...report.highlights.map((h) => [h.label, h.value])];
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n');
}
