// Tetos de gasto com IA. Puro: o gasto e o teto entram por parâmetro; quem soma o gasto é `budget-guard.ts`.
// O teto diário vem de AI_DAILY_LIMIT_USD (opcional). Sem a variável, ou com valor que não é número positivo, não há teto
// diário. O teto mensal é de cada empresa, gravado pela tela Custos (sem limite por padrão).

export interface BudgetCheck {
  /** false quando o teto do dia foi alcançado. */
  ok: boolean;
  /** Quanto ainda cabe hoje em US$; null quando não há teto. */
  remainingUsd: number | null;
}

/** O teto do dia em US$, lido do texto da variável de ambiente; null sem teto. */
export function parseDailyLimit(raw: string | undefined): number | null {
  if (raw === undefined) return null;
  const value = Number(raw.trim().replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/** O gasto de hoje ainda cabe no teto? Quem chega ao teto é recusado (gasto igual ao teto já fecha o dia). */
export function checkBudget({ spentTodayUsd, limitUsd }: { spentTodayUsd: number; limitUsd: number | null }): BudgetCheck {
  if (limitUsd === null) return { ok: true, remainingUsd: null };
  const remaining = Math.max(0, limitUsd - spentTodayUsd);
  return { ok: spentTodayUsd < limitUsd, remainingUsd: remaining };
}

/** Mensagem em português para a recusa por teto. */
export function budgetMessage(limitUsd: number): string {
  return `O teto diário de gasto com IA (US$ ${limitUsd.toFixed(2).replace('.', ',')}) foi alcançado hoje. Os pedidos voltam amanhã, ou aumente AI_DAILY_LIMIT_USD no servidor.`;
}

// São Paulo não tem mais horário de verão desde 2019: o dia vai de 00:00 a 24:00 em UTC−3.
const SAO_PAULO_OFFSET_HOURS = 3;

/** O instante (UTC) em que o dia de São Paulo de `now` começou. */
export function startOfDaySaoPaulo(now: Date): Date {
  const shifted = new Date(now.getTime() - SAO_PAULO_OFFSET_HOURS * 3_600_000);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate(), SAO_PAULO_OFFSET_HOURS));
}

/** O dia de São Paulo de um instante, como YYYY-MM-DD. */
export function dayKeySaoPaulo(instant: Date): string {
  return new Date(instant.getTime() - SAO_PAULO_OFFSET_HOURS * 3_600_000).toISOString().slice(0, 10);
}

// ---------- Teto mensal por empresa (tela Custos) ----------

export const DEFAULT_ALERT_PCT = 80;
export const MAX_MONTHLY_LIMIT_USD = 1_000_000;

export type MonthlyLevel = 'sem_limite' | 'ok' | 'perto' | 'atingido';

export interface MonthlyLimit {
  /** Limite do mês em US$; null = sem limite. */
  limitUsd: number | null;
  /** Percentual do limite a partir do qual a tela avisa. */
  alertPct: number;
}

export interface MonthlyStatus extends MonthlyLimit {
  /** Gasto estimado do mês em US$. */
  spentUsd: number;
  /** Quanto do limite já foi usado, em %; null sem limite. */
  pct: number | null;
  level: MonthlyLevel;
}

/** O instante (UTC) em que o mês de São Paulo de `now` começou. */
export function startOfMonthSaoPaulo(now: Date): Date {
  const shifted = new Date(now.getTime() - SAO_PAULO_OFFSET_HOURS * 3_600_000);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1, SAO_PAULO_OFFSET_HOURS));
}

/** Onde o gasto do mês está em relação ao teto. Gasto igual ao limite já é `atingido`. */
export function monthlyStatus(spentUsd: number, { limitUsd, alertPct }: MonthlyLimit): MonthlyStatus {
  if (limitUsd === null) return { limitUsd, alertPct, spentUsd, pct: null, level: 'sem_limite' };
  const pct = (spentUsd / limitUsd) * 100;
  const level: MonthlyLevel = spentUsd >= limitUsd ? 'atingido' : pct >= alertPct ? 'perto' : 'ok';
  return { limitUsd, alertPct, spentUsd, pct, level };
}

/** Mensagem em português para a recusa pelo teto mensal. */
export function monthlyBudgetMessage(limitUsd: number): string {
  return `O limite mensal de gasto com IA desta empresa (US$ ${limitUsd.toFixed(2).replace('.', ',')}, custo estimado) foi atingido. Aumente ou remova o limite em Ajustes > Custos, ou espere o próximo mês.`;
}

const toNumber = (v: unknown): number => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.trim().replace(',', '.')) : NaN);

/** Lê o pedido de gravação do teto. Limite vazio ou null remove; percentual ausente vale 80. Devolve a frase do erro se inválido. */
export function parseMonthlyLimitInput(body: Record<string, unknown>): MonthlyLimit | { error: string } {
  const raw = body.limitUsd;
  let limitUsd: number | null = null;
  // Campo ausente é erro: um corpo incompleto não pode apagar o limite sem querer
  if (raw === undefined) return { error: 'Informe o limite mensal em dólares (ou deixe vazio para não limitar).' };
  if (raw !== null && !(typeof raw === 'string' && !raw.trim())) {
    const value = Math.round(toNumber(raw) * 100) / 100;
    if (!(value >= 0.01 && value <= MAX_MONTHLY_LIMIT_USD)) return { error: 'O limite mensal deve ser um valor em dólares entre 0,01 e 1.000.000, ou vazio para não limitar.' };
    limitUsd = value;
  }
  const alertPct = body.alertPct === undefined || body.alertPct === null || body.alertPct === '' ? DEFAULT_ALERT_PCT : toNumber(body.alertPct);
  if (!(Number.isInteger(alertPct) && alertPct >= 1 && alertPct <= 100)) return { error: 'O percentual de aviso deve ser um número inteiro de 1 a 100.' };
  return { limitUsd, alertPct };
}
