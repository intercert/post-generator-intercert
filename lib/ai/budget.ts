// Teto diário de gasto com IA. Puro: o gasto do dia e o teto entram por parâmetro; quem soma o gasto é `budget-guard.ts`.
// O teto vem de AI_DAILY_LIMIT_USD (opcional). Sem a variável, ou com valor que não é número positivo, não há teto.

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
