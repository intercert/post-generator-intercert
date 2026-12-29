// Agregação do uso de IA para a tela Custos e para `GET /api/ia/uso`: funções puras sobre as linhas de `AiUsage`.
// Sem banco, sem Next e sem importar o cliente das IAs (a tela também usa os tipos daqui).
import { getUsdRate } from '@/lib/money/rate';
import { dayKeySaoPaulo, startOfDaySaoPaulo } from '@/lib/ai/budget';

export const USAGE_PERIODS = ['7d', '30d', '90d'] as const;
export type UsagePeriod = (typeof USAGE_PERIODS)[number];
export const PERIOD_DAYS: Record<UsagePeriod, number> = { '7d': 7, '30d': 30, '90d': 90 };

/** O período do pedido (`?periodo=`); texto ausente ou fora da lista vira 30 dias. */
export function parsePeriod(value: string | null | undefined): UsagePeriod {
  return USAGE_PERIODS.find((p) => p === value) ?? '30d';
}

/** O primeiro instante do período: o início do dia de São Paulo `days - 1` dias antes de hoje. */
export function periodStart(period: UsagePeriod, now: Date): Date {
  return new Date(startOfDaySaoPaulo(now).getTime() - (PERIOD_DAYS[period] - 1) * 86_400_000);
}

/** Uma linha de `AiUsage`, só o que a soma precisa. */
export interface UsageRow {
  task: string;
  provider: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  /** Custo estimado em micro-dólares; nulo quando não deu para estimar. */
  costMicroUsd: number | null;
  ms: number;
  ok: boolean;
  createdAt: Date | string;
}

export const TASK_LABELS: Record<string, string> = {
  'texto-post': 'Texto do post',
  'imagem-post': 'Imagem do post',
  'analise-marca': 'Análise da marca',
  'pauta-mensal': 'Pauta do mês',
  'revisao-marca': 'Revisão de marca',
  'plano-pedido': 'Plano do pedido',
  'analise-resultados': 'Análise dos resultados',
  'funil-marketing': 'Funil de marketing',
  'estrategia-comercial': 'Estratégia comercial',
  'roteiro-video': 'Roteiro de vídeo',
  'pesquisa-mercado': 'Pesquisa de mercado',
  'plano-anuncios': 'Plano de anúncios',
  'plano-trafego': 'Plano de tráfego pago',
  'conversa-produto': 'Conversa sobre produto',
  'retorno-lead': 'Mensagem de retorno a lead',
  'resposta-social': 'Resposta de comentário ou Direct'
};

export const PROVIDER_NAMES: Record<string, string> = {
  openai: 'OpenAI',
  gemini: 'Google Gemini',
  claude: 'Anthropic Claude'
};

export interface UsageGroup {
  key: string;
  label: string;
  calls: number;
  failures: number;
  /** Chamadas com custo estimado. */
  withCost: number;
  /** Soma do custo estimado em US$; null quando nenhuma chamada do grupo tem custo (a tela mostra "Sem dado"). */
  costUsd: number | null;
  inputTokens: number;
  outputTokens: number;
}

export interface UsageDay {
  /** YYYY-MM-DD no fuso de São Paulo. */
  day: string;
  calls: number;
  costUsd: number;
}

export interface UsageSummary {
  period: UsagePeriod;
  /** Cobertura do OKR-4: das chamadas que deram certo, quantas têm custo estimado. */
  coverage: { registered: number; succeeded: number; withCost: number; pct: number | null };
  totals: { calls: number; failures: number; costUsd: number | null; inputTokens: number; outputTokens: number };
  byTask: UsageGroup[];
  byProvider: UsageGroup[];
  byDay: UsageDay[];
  today: { day: string; spentUsd: number; limitUsd: number | null; remainingUsd: number | null; reached: boolean };
}

const toUsd = (micro: number): number => micro / 1_000_000;

interface Acc {
  calls: number;
  failures: number;
  withCost: number;
  costMicro: number;
  inputTokens: number;
  outputTokens: number;
}

const emptyAcc = (): Acc => ({ calls: 0, failures: 0, withCost: 0, costMicro: 0, inputTokens: 0, outputTokens: 0 });

function add(acc: Acc, row: UsageRow): void {
  acc.calls += 1;
  if (!row.ok) acc.failures += 1;
  if (row.costMicroUsd !== null) {
    acc.withCost += 1;
    acc.costMicro += row.costMicroUsd;
  }
  acc.inputTokens += row.inputTokens ?? 0;
  acc.outputTokens += row.outputTokens ?? 0;
}

function toGroup(key: string, label: string, acc: Acc): UsageGroup {
  return {
    key,
    label,
    calls: acc.calls,
    failures: acc.failures,
    withCost: acc.withCost,
    costUsd: acc.withCost > 0 ? toUsd(acc.costMicro) : null,
    inputTokens: acc.inputTokens,
    outputTokens: acc.outputTokens
  };
}

/** Agrupa por `keyOf`; os grupos saem do mais caro para o mais barato e, em empate, do mais chamado. */
function groupBy(rows: readonly UsageRow[], keyOf: (r: UsageRow) => string, labelOf: (key: string) => string): UsageGroup[] {
  const map = new Map<string, Acc>();
  for (const row of rows) {
    const key = keyOf(row);
    const acc = map.get(key) ?? emptyAcc();
    add(acc, row);
    map.set(key, acc);
  }
  return [...map.entries()]
    .map(([key, acc]) => toGroup(key, labelOf(key), acc))
    .sort((a, b) => (b.costUsd ?? -1) - (a.costUsd ?? -1) || b.calls - a.calls || a.label.localeCompare(b.label, 'pt-BR'));
}

/** Soma o uso das linhas do período. `now` e `limitUsd` entram por parâmetro; nenhuma linha fora do período é contada. */
export function summarizeUsage(rows: readonly UsageRow[], opts: { period: UsagePeriod; now: Date; limitUsd: number | null }): UsageSummary {
  const { period, now, limitUsd } = opts;
  const start = periodStart(period, now).getTime();
  const end = now.getTime();
  const inPeriod = rows.filter((r) => {
    const t = new Date(r.createdAt).getTime();
    return Number.isFinite(t) && t >= start && t <= end;
  });

  const all = emptyAcc();
  let succeeded = 0;
  let succeededWithCost = 0;
  for (const row of inPeriod) {
    add(all, row);
    if (row.ok) {
      succeeded += 1;
      if (row.costMicroUsd !== null) succeededWithCost += 1;
    }
  }

  // Um item por dia do período, inclusive os dias sem chamada
  const days = new Map<string, { calls: number; micro: number }>();
  for (let i = 0; i < PERIOD_DAYS[period]; i++) days.set(dayKeySaoPaulo(new Date(start + i * 86_400_000 + 12 * 3_600_000)), { calls: 0, micro: 0 });
  for (const row of inPeriod) {
    const bucket = days.get(dayKeySaoPaulo(new Date(row.createdAt)));
    if (!bucket) continue;
    bucket.calls += 1;
    bucket.micro += row.costMicroUsd ?? 0;
  }
  const byDay: UsageDay[] = [...days.entries()].map(([day, b]) => ({ day, calls: b.calls, costUsd: toUsd(b.micro) }));

  const todayKey = dayKeySaoPaulo(now);
  const spentUsd = byDay.find((d) => d.day === todayKey)?.costUsd ?? 0;
  const remainingUsd = limitUsd === null ? null : Math.max(0, limitUsd - spentUsd);

  return {
    period,
    coverage: { registered: all.calls, succeeded, withCost: succeededWithCost, pct: succeeded > 0 ? Math.round((succeededWithCost / succeeded) * 1000) / 10 : null },
    totals: { calls: all.calls, failures: all.failures, costUsd: all.withCost > 0 ? toUsd(all.costMicro) : null, inputTokens: all.inputTokens, outputTokens: all.outputTokens },
    byTask: groupBy(inPeriod, (r) => r.task, (k) => TASK_LABELS[k] ?? k),
    byProvider: groupBy(inPeriod, (r) => r.provider, (k) => PROVIDER_NAMES[k] ?? k),
    byDay,
    today: { day: todayKey, spentUsd, limitUsd, remainingUsd, reached: limitUsd !== null && spentUsd >= limitUsd }
  };
}

/** Custo (guardado em US$) para a tela, em reais quando há cotação; custo minúsculo mostra mais casas; null vira "Sem dado". */
export function formatUsd(value: number | null): string {
  if (value === null) return 'Sem dado';
  const rate = getUsdRate();
  const shown = rate ? value * rate.valor : value;
  const digits = shown === 0 ? 2 : shown < 0.01 ? 5 : shown < 1 ? 4 : 2;
  const symbol = rate ? 'R$' : 'US$';
  return symbol + ' ' + shown.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
