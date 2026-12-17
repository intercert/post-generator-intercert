// A atividade da conta nos posts (publicações, curtidas, comentários e melhores horários para postar), calculada das
// mídias listadas pela Meta. Só precisa de `instagram_basic`: vale mesmo sem a permissão de insights. Função pura, sem
// imports de servidor. Curtida ou comentário nulo é "a Meta não mandou" e nunca vira zero.
import { addDays, BAND_LABELS, dayRange, PERIOD_DAYS, WEEKDAYS, WEEKDAY_NAMES, type HeatmapData, type PeriodId } from '@/lib/account-view';
import type { MediaPostView } from '@/lib/publishing/media-view';

export interface ActivityTotal {
  total: number | null;
  /** Variação contra o período anterior, em %; nulo quando não dá para comparar. */
  deltaPercent: number | null;
}

export interface ActivityView {
  /** A Meta listou algum post da conta. */
  hasPosts: boolean;
  publicados: ActivityTotal & { total: number; anterior: number; reels: number; feed: number; carrosseis: number; porDia: number[] };
  curtidas: ActivityTotal;
  comentarios: ActivityTotal;
  interacoes: ActivityTotal & { porDia: number[]; mediaPorPost: number | null };
  /** Média de interações por post em cada dia da semana e faixa de 3 horas (últimos 90 dias). */
  horarios: HeatmapData | null;
}

const SAO_PAULO_OFFSET_MS = 3 * 60 * 60 * 1000;
const HEATMAP_DAYS = 90;
const HEATMAP_MIN_POSTS = 5;

/** O dia (YYYY-MM-DD) e a hora em São Paulo de um instante. */
function localParts(iso: string): { day: string; hour: number; weekday: number } | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const local = new Date(ms - SAO_PAULO_OFFSET_MS);
  // getUTC* sobre o instante deslocado dá a hora de parede de São Paulo; domingo é 0 e vira o último
  return { day: local.toISOString().slice(0, 10), hour: local.getUTCHours(), weekday: (local.getUTCDay() + 6) % 7 };
}

function percent(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

const sumOrNull = (values: readonly (number | null)[]): number | null => {
  const known = values.filter((v): v is number => v !== null);
  return known.length === 0 ? null : known.reduce((a, b) => a + b, 0);
};

/** Curtidas mais comentários de um post; nulo se a Meta não mandou nenhum dos dois. */
export function basicInteractions(post: MediaPostView): number | null {
  const likes = post.ultima?.valores.likes ?? post.contagens?.likes ?? null;
  const comments = post.ultima?.valores.comments ?? post.contagens?.comments ?? null;
  return likes === null && comments === null ? null : (likes ?? 0) + (comments ?? 0);
}

function postingHeatmap(posts: readonly MediaPostView[], today: string): HeatmapData | null {
  const since = addDays(today, -HEATMAP_DAYS);
  const sums = WEEKDAYS.map(() => BAND_LABELS.map(() => 0));
  const counts = WEEKDAYS.map(() => BAND_LABELS.map(() => 0));
  let used = 0;
  for (const post of posts) {
    const value = basicInteractions(post);
    const at = localParts(post.publishedAt);
    if (value === null || !at || at.day < since || at.day >= today) continue;
    const band = Math.floor(at.hour / 3);
    sums[at.weekday][band] += value;
    counts[at.weekday][band] += 1;
    used++;
  }
  if (used < HEATMAP_MIN_POSTS) return null;
  const means = sums.map((row, w) => row.map((sum, b) => (counts[w][b] === 0 ? 0 : sum / counts[w][b])));
  const max = Math.max(...means.flat());
  if (max <= 0) return null;
  let peak: HeatmapData['peak'] = null;
  let best = -1;
  means.forEach((row, w) =>
    row.forEach((mean, b) => {
      if (mean > best) {
        best = mean;
        peak = { day: WEEKDAYS[w], dayName: WEEKDAY_NAMES[w], band: BAND_LABELS[b], people: Math.round(mean) };
      }
    })
  );
  const values = means.map((row) => row.map((v) => (v <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((v / max) * 4))))));
  return { rows: WEEKDAYS, columns: BAND_LABELS, values, peak };
}

/** A atividade do período (que termina ontem, como a Visão geral) contra o período anterior de mesmo tamanho. */
export function buildActivity(posts: readonly MediaPostView[], period: PeriodId, today: string): ActivityView {
  const count = PERIOD_DAYS[period];
  const last = addDays(today, -1);
  const days = dayRange(last, count);
  const previousDays = dayRange(addDays(last, -count), count);
  const inCurrent = new Set(days);
  const inPrevious = new Set(previousDays);

  const current: MediaPostView[] = [];
  const previous: MediaPostView[] = [];
  const perDay = new Map<string, number>();
  const perDayInteractions = new Map<string, number>();
  for (const post of posts) {
    const at = localParts(post.publishedAt);
    if (!at) continue;
    if (inCurrent.has(at.day)) {
      current.push(post);
      perDay.set(at.day, (perDay.get(at.day) ?? 0) + 1);
      perDayInteractions.set(at.day, (perDayInteractions.get(at.day) ?? 0) + (basicInteractions(post) ?? 0));
    } else if (inPrevious.has(at.day)) previous.push(post);
  }

  const total = (list: readonly MediaPostView[], pick: (p: MediaPostView) => number | null) => sumOrNull(list.map(pick));
  const likes = (p: MediaPostView) => p.ultima?.valores.likes ?? p.contagens?.likes ?? null;
  const comments = (p: MediaPostView) => p.ultima?.valores.comments ?? p.contagens?.comments ?? null;
  const totalOf = (pick: (p: MediaPostView) => number | null): ActivityTotal => {
    const cur = total(current, pick);
    return { total: cur, deltaPercent: percent(cur, total(previous, pick)) };
  };
  const withInteractions = current.map(basicInteractions).filter((v): v is number => v !== null);
  const interactionsTotal = sumOrNull(withInteractions);

  return {
    hasPosts: posts.length > 0,
    publicados: {
      total: current.length,
      anterior: previous.length,
      deltaPercent: percent(current.length, previous.length),
      reels: current.filter((p) => p.tipo === 'REELS').length,
      feed: current.filter((p) => p.tipo === 'FEED').length,
      carrosseis: current.filter((p) => p.tipo === 'CAROUSEL').length,
      porDia: days.map((d) => perDay.get(d) ?? 0)
    },
    curtidas: totalOf(likes),
    comentarios: totalOf(comments),
    interacoes: {
      ...totalOf(basicInteractions),
      porDia: days.map((d) => perDayInteractions.get(d) ?? 0),
      mediaPorPost: interactionsTotal === null ? null : Math.round(interactionsTotal / withInteractions.length)
    },
    horarios: postingHeatmap(posts, today)
  };
}
