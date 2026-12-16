// Números da CONTA do Instagram pela Meta (graph.facebook.com): seguidores, métricas do dia, público e horários.
// Os insights dos posts ficam em instagram-meta.ts, que não muda. O fetch é injetável para os testes. O token vai só
// no parâmetro access_token (metaCall) e nunca entra em mensagem, aviso nem resultado.
//
// Pontos NÃO verificados contra a conta real (a doc da Meta tem trechos "em desenvolvimento" e conflitos):
// - o "dia" da Meta (fuso) e se `until` é aberto ou fechado; aqui o dia é o de São Paulo (UTC-3), com until = since + 24 h;
// - `profile_views`, `follower_count` e `online_followers` não aparecem na tabela atual da doc; se a Meta recusar,
//   o número fica "sem dado" com o motivo, e o resto segue;
// - `timeframe=this_month` (últimos 30 dias, segundo a doc) no lugar de `last_30_days`, que a doc diz estar fora desde a v20.
import { ApiError } from '@/lib/api-error';
import { ACCESS_CODES, MetaRefusal, metaCall } from '@/lib/publishing/meta-call';
import {
  DAILY_LABEL,
  EMPTY_DAILY,
  type AgeGenderCount,
  type DailyKey,
  type DailyValues,
  type Gender,
  type NamedCount,
  type OnlineDay
} from '@/lib/publishing/account-insights-types';

const DAY_SECONDS = 24 * 60 * 60;
/** São Paulo fica em UTC-3 o ano todo (sem horário de verão desde 2019). */
const SAO_PAULO_OFFSET_HOURS = 3;
/** A Meta aceita no máximo 30 dias por chamada de série. */
export const MAX_WINDOW_DAYS = 30;

/** Métricas do dia pedidas em `total_value`, com o campo de `DailyValues` que cada uma preenche. */
const DAILY_METRICS: ReadonlyArray<{ metric: string; key: DailyKey }> = [
  { metric: 'reach', key: 'reach' },
  { metric: 'views', key: 'views' },
  { metric: 'profile_views', key: 'profileViews' },
  { metric: 'accounts_engaged', key: 'accountsEngaged' },
  { metric: 'total_interactions', key: 'totalInteractions' },
  { metric: 'profile_links_taps', key: 'profileLinksTaps' }
];

export interface DayReading {
  valores: DailyValues;
  /** Números que a Meta recusou neste dia (viram aviso em português). */
  recusadas: DailyKey[];
}

export interface AudienceReading {
  ageGender: AgeGenderCount[] | null;
  cities: NamedCount[] | null;
  countries: NamedCount[] | null;
  engaged: AgeGenderCount[] | null;
  online: OnlineDay[] | null;
  /** Um aviso em português por parte que a Meta recusou ou devolveu vazia. */
  avisos: string[];
}

export interface AccountInsightsProvider {
  /** Total de seguidores agora; nulo se a Meta não devolveu. */
  lerSeguidores(token: string, igUserId: string): Promise<number | null>;
  /** Números de um dia (YYYY-MM-DD). `ignorar` são métricas já recusadas nesta rodada: nem são pedidas de novo. */
  lerDia(token: string, igUserId: string, day: string, ignorar?: ReadonlySet<DailyKey>): Promise<DayReading>;
  /** Seguidores novos por dia entre dois dias (no máximo 30), pela série diária. Dia sem valor fica de fora do mapa. */
  lerNovosSeguidores(token: string, igUserId: string, firstDay: string, lastDay: string): Promise<Record<string, number>>;
  /** Público (idade, gênero, cidades, países, engajados) e seguidores online por hora. */
  lerPublico(token: string, igUserId: string): Promise<AudienceReading>;
}

// ---------------------------------------------------------------- datas

/** Início do dia (00:00 em São Paulo) em segundos Unix. */
export function dayStartUnix(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d, SAO_PAULO_OFFSET_HOURS) / 1000;
}

/** O dia (YYYY-MM-DD) que uma data da Meta fecha: a série diária marca o FIM do dia, então vale 24 h antes. */
export function dayEndingAt(endTime: string): string | null {
  const ms = Date.parse(endTime);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms - DAY_SECONDS * 1000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------- leitura das respostas

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

interface MetricItem {
  name?: unknown;
  values?: Array<{ value?: unknown; end_time?: unknown }>;
  total_value?: {
    value?: unknown;
    breakdowns?: Array<{ dimension_keys?: unknown; results?: Array<{ dimension_values?: unknown; value?: unknown }> }>;
  };
}

function itemsOf(body: unknown): MetricItem[] {
  const data = (body as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? (data as MetricItem[]) : [];
}

/** O total de uma métrica `total_value`; nulo se a Meta não a devolveu (nunca zero no lugar de "sem dado"). */
function totalOf(items: MetricItem[], metric: string): number | null {
  const item = items.find((i) => i?.name === metric);
  const value = item?.total_value?.value;
  return isNum(value) ? value : null;
}

/** As linhas de uma divisão (breakdown) de demografia: cada uma com os valores das dimensões e a contagem. */
function breakdownRows(items: MetricItem[], metric: string): Array<{ dims: string[]; value: number }> {
  const item = items.find((i) => i?.name === metric);
  const rows: Array<{ dims: string[]; value: number }> = [];
  for (const breakdown of item?.total_value?.breakdowns ?? []) {
    for (const result of breakdown?.results ?? []) {
      const dims = Array.isArray(result?.dimension_values) ? result.dimension_values.map(String) : [];
      if (dims.length > 0 && isNum(result?.value)) rows.push({ dims, value: result.value });
    }
  }
  return rows;
}

const GENDERS: readonly string[] = ['F', 'M', 'U'];

export function parseAgeGender(items: MetricItem[], metric: string): AgeGenderCount[] | null {
  const out: AgeGenderCount[] = [];
  for (const { dims, value } of breakdownRows(items, metric)) {
    // As dimensões vêm na ordem pedida (age, gender); aceita também a ordem trocada
    const gender = dims.find((d) => GENDERS.includes(d));
    const age = dims.find((d) => !GENDERS.includes(d) && /\d/.test(d));
    if (gender && age) out.push({ age, gender: gender as Gender, value });
  }
  return out.length > 0 ? out : null;
}

export function parseNamed(items: MetricItem[], metric: string): NamedCount[] | null {
  const out = breakdownRows(items, metric).map(({ dims, value }) => ({ name: dims[dims.length - 1], value }));
  return out.length > 0 ? out.sort((a, b) => b.value - a.value) : null;
}

/** `online_followers`: uma entrada por dia, com um mapa hora → quantidade. */
export function parseOnline(items: MetricItem[]): OnlineDay[] | null {
  const item = items.find((i) => i?.name === 'online_followers');
  const out: OnlineDay[] = [];
  for (const entry of item?.values ?? []) {
    const day = typeof entry?.end_time === 'string' ? dayEndingAt(entry.end_time) : null;
    const map = entry?.value;
    if (!day || !map || typeof map !== 'object') continue;
    const hours: Record<string, number> = {};
    for (const [hour, count] of Object.entries(map as Record<string, unknown>)) {
      if (/^\d{1,2}$/.test(hour) && Number(hour) < 24 && isNum(count)) hours[String(Number(hour))] = count;
    }
    if (Object.keys(hours).length > 0) out.push({ day, hours });
  }
  return out.length > 0 ? out : null;
}

// ---------------------------------------------------------------- provedor

function isMetricRefusal(error: unknown): error is MetaRefusal {
  return error instanceof MetaRefusal && !(error.code !== undefined && ACCESS_CODES.includes(error.code));
}

/** Aviso em português para uma parte que a Meta recusou. Sem o texto da Meta, que pode ser longo. */
function refusedWarning(what: string, error: MetaRefusal): string {
  return `Sem dado de ${what}: a Meta recusou o pedido${error.code !== undefined ? ` (código ${error.code})` : ''}. Isso acontece com contas pequenas, métricas ainda em desenvolvimento ou dados que a Meta ainda não liberou.`;
}

export function accountInsightsProvider(fetchImpl: typeof fetch = fetch): AccountInsightsProvider {
  const call = metaCall(fetchImpl);
  const insights = (igUserId: string) => `${encodeURIComponent(igUserId)}/insights`;

  async function readDayMetrics(token: string, igUserId: string, day: string, metrics: readonly string[]): Promise<MetricItem[]> {
    const since = dayStartUnix(day);
    const body = await call('GET', insights(igUserId), token, {
      metric: metrics.join(','),
      period: 'day',
      metric_type: 'total_value',
      since: String(since),
      until: String(since + DAY_SECONDS)
    });
    return itemsOf(body);
  }

  /** Demografia de uma métrica; devolve também o aviso se a Meta recusou. Token e rede sobem como erro. */
  async function readDemographics<T>(
    token: string,
    igUserId: string,
    metric: string,
    breakdown: string,
    parse: (items: MetricItem[], metric: string) => T | null,
    what: string,
    avisos: string[]
  ): Promise<T | null> {
    try {
      const body = await call('GET', insights(igUserId), token, { metric, period: 'lifetime', metric_type: 'total_value', timeframe: 'this_month', breakdown });
      const parsed = parse(itemsOf(body), metric);
      if (!parsed) avisos.push(`Sem dado de ${what}: a Meta devolveu vazio. Ela pode levar até 48 horas para liberar.`);
      return parsed;
    } catch (error) {
      if (!isMetricRefusal(error)) throw error;
      avisos.push(refusedWarning(what, error));
      return null;
    }
  }

  return {
    async lerSeguidores(token, igUserId) {
      const body = (await call('GET', encodeURIComponent(igUserId), token, { fields: 'followers_count' })) as { followers_count?: unknown } | null;
      return isNum(body?.followers_count) ? body.followers_count : null;
    },

    async lerDia(token, igUserId, day, ignorar = new Set()) {
      const wanted = DAILY_METRICS.filter((m) => !ignorar.has(m.key));
      const valores: DailyValues = { ...EMPTY_DAILY };
      const recusadas: DailyKey[] = [];
      if (wanted.length === 0) return { valores, recusadas };

      try {
        const items = await readDayMetrics(token, igUserId, day, wanted.map((m) => m.metric));
        for (const m of wanted) valores[m.key] = totalOf(items, m.metric);
        return { valores, recusadas };
      } catch (error) {
        // Uma métrica recusada derruba o pedido inteiro: tenta uma a uma. Token ruim e rede sobem.
        if (!isMetricRefusal(error)) throw error;
      }

      for (const m of wanted) {
        try {
          valores[m.key] = totalOf(await readDayMetrics(token, igUserId, day, [m.metric]), m.metric);
        } catch (inner) {
          if (!isMetricRefusal(inner)) throw inner;
          recusadas.push(m.key);
        }
      }
      return { valores, recusadas };
    },

    async lerNovosSeguidores(token, igUserId, firstDay, lastDay) {
      const since = dayStartUnix(firstDay);
      const until = dayStartUnix(lastDay) + DAY_SECONDS;
      if ((until - since) / DAY_SECONDS > MAX_WINDOW_DAYS) throw new ApiError('A janela de seguidores novos passa de 30 dias.', 400);
      const body = await call('GET', insights(igUserId), token, {
        metric: 'follower_count',
        period: 'day',
        metric_type: 'time_series',
        since: String(since),
        until: String(until)
      });
      const out: Record<string, number> = {};
      for (const entry of itemsOf(body).find((i) => i?.name === 'follower_count')?.values ?? []) {
        const day = typeof entry?.end_time === 'string' ? dayEndingAt(entry.end_time) : null;
        if (day && isNum(entry?.value)) out[day] = entry.value;
      }
      return out;
    },

    async lerPublico(token, igUserId) {
      const avisos: string[] = [];
      const ageGender = await readDemographics(token, igUserId, 'follower_demographics', 'age,gender', parseAgeGender, 'idade e gênero dos seguidores', avisos);
      const cities = await readDemographics(token, igUserId, 'follower_demographics', 'city', parseNamed, 'cidades dos seguidores', avisos);
      const countries = await readDemographics(token, igUserId, 'follower_demographics', 'country', parseNamed, 'países dos seguidores', avisos);
      const engaged = await readDemographics(token, igUserId, 'engaged_audience_demographics', 'age,gender', parseAgeGender, 'idade e gênero do público engajado', avisos);

      let online: OnlineDay[] | null = null;
      try {
        const now = Math.floor(Date.now() / 1000);
        const body = await call('GET', insights(igUserId), token, {
          metric: 'online_followers',
          period: 'lifetime',
          since: String(now - (MAX_WINDOW_DAYS - 1) * DAY_SECONDS),
          until: String(now)
        });
        online = parseOnline(itemsOf(body));
        if (!online) avisos.push('Sem dado dos horários em que os seguidores estão online: a Meta devolveu vazio.');
      } catch (error) {
        if (!isMetricRefusal(error)) throw error;
        avisos.push(refusedWarning('seguidores online por horário', error));
      }
      return { ageGender, cities, countries, engaged, online, avisos };
    }
  };
}

/** Aviso único, em português, para as métricas do dia recusadas. */
export function refusedDailyWarning(keys: readonly DailyKey[]): string | null {
  if (keys.length === 0) return null;
  return `Sem dado de ${keys.map((k) => DAILY_LABEL[k]).join(', ')}: a Meta recusou esses números.`;
}
