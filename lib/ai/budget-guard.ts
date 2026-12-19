// O ponto central que recusa novas chamadas pagas de IA (texto e imagem) quando um teto de gasto foi alcançado: o diário do
// servidor (AI_DAILY_LIMIT_USD) ou o mensal da empresa (tela Custos). Quem chama IA passa por aqui antes: `completeText`,
// `/api/generate`, `/api/analyze`, o Diretor de arte e o texto das peças do funil. A conta é feita por `budget.ts`; aqui
// ficam as leituras e o erro 429.
//
// Escolha: se a consulta do teto ou do gasto falhar (banco fora, tabela ainda sem migração), a chamada SEGUE e só o nome do
// erro vai para o log. O teto é proteção de custo sobre um valor estimado; não vale derrubar a geração por causa dele.
// Como a conferência é feita antes de cada pedido, o que já começou termina e o gasto pode passar um pouco do limite.
import { ApiError } from '@/lib/api-error';
import {
  budgetMessage,
  checkBudget,
  DEFAULT_ALERT_PCT,
  monthlyBudgetMessage,
  monthlyStatus,
  parseDailyLimit,
  startOfDaySaoPaulo,
  startOfMonthSaoPaulo,
  type MonthlyLimit,
  type MonthlyStatus
} from '@/lib/ai/budget';
import { fromMicroUsd } from '@/lib/ai/pricing';

export interface BudgetDeps {
  /** O teto em US$ (null = sem teto). Padrão: AI_DAILY_LIMIT_USD. */
  limitUsd?: number | null;
  /** Quanto já foi gasto hoje em US$. Padrão: soma de `AiUsage` do dia de São Paulo. */
  spentTodayUsd?: () => Promise<number>;
  now?: () => Date;
  /** A situação do teto mensal da empresa. Padrão: `monthlyBudgetStatus`. */
  monthly?: () => Promise<MonthlyStatus>;
}

const workspaceOf = async (workspaceId: string | undefined): Promise<string> => workspaceId ?? (await (await import('@/lib/db')).currentWorkspaceId());

async function spentSince(workspaceId: string, since: Date): Promise<number> {
  const { getPrisma } = await import('@/lib/prisma');
  const sum = await getPrisma().aiUsage.aggregate({
    where: { workspaceId, createdAt: { gte: since } },
    _sum: { costMicroUsd: true }
  });
  return fromMicroUsd(Number(sum._sum.costMicroUsd ?? 0));
}

/** Gasto estimado de hoje (dia de São Paulo) da empresa, em US$. Chamadas sem custo estimado não entram. */
export async function spentTodayUsd(workspaceId: string | undefined, now: Date = new Date()): Promise<number> {
  return spentSince(await workspaceOf(workspaceId), startOfDaySaoPaulo(now));
}

/** O teto mensal gravado da empresa; sem linha, não há limite. */
export async function readMonthlyLimit(workspaceId: string): Promise<MonthlyLimit> {
  const { getPrisma } = await import('@/lib/prisma');
  const row = await getPrisma().aiSpendLimit.findUnique({ where: { workspaceId }, select: { monthlyLimitCents: true, alertPct: true } });
  const cents = row?.monthlyLimitCents ?? null;
  return { limitUsd: cents === null ? null : cents / 100, alertPct: row?.alertPct ?? DEFAULT_ALERT_PCT };
}

/** Grava o teto mensal da empresa (limite null = sem limite). */
export async function saveMonthlyLimit(workspaceId: string, { limitUsd, alertPct }: MonthlyLimit): Promise<void> {
  const { getPrisma } = await import('@/lib/prisma');
  const data = { monthlyLimitCents: limitUsd === null ? null : Math.round(limitUsd * 100), alertPct };
  await getPrisma().aiSpendLimit.upsert({ where: { workspaceId }, update: data, create: { workspaceId, ...data } });
}

/** Limite e gasto estimado do mês (São Paulo) da empresa. Sem `sempreSomar`, não soma o gasto de quem não tem limite. */
export async function monthlyBudgetStatus(workspaceId: string | undefined, now: Date = new Date(), sempreSomar = false): Promise<MonthlyStatus> {
  const id = await workspaceOf(workspaceId);
  const limit = await readMonthlyLimit(id);
  const spent = limit.limitUsd === null && !sempreSomar ? 0 : await spentSince(id, startOfMonthSaoPaulo(now));
  return monthlyStatus(spent, limit);
}

/** Lança ApiError 429 quando o teto mensal da empresa foi atingido. Se não der para conferir, deixa passar. */
async function assertWithinMonthlyLimit(workspaceId: string | undefined, deps: BudgetDeps): Promise<void> {
  let status: MonthlyStatus;
  try {
    status = await (deps.monthly ? deps.monthly() : monthlyBudgetStatus(workspaceId, deps.now?.()));
  } catch (error) {
    console.warn('Não foi possível conferir o teto mensal de IA:', error instanceof Error ? error.name : 'erro desconhecido');
    return;
  }
  if (status.level === 'atingido' && status.limitUsd !== null) throw new ApiError(monthlyBudgetMessage(status.limitUsd), 429);
}

/**
 * Lança ApiError 429 quando o teto do dia (servidor) ou o do mês (empresa) passou. O nome ficou do primeiro teto; vale para
 * os dois. Se não der para ler o gasto, deixa passar: o teto é proteção, não trava.
 */
export async function assertWithinDailyBudget(workspaceId?: string, deps: BudgetDeps = {}): Promise<void> {
  await assertDaily(workspaceId, deps);
  await assertWithinMonthlyLimit(workspaceId, deps);
}

async function assertDaily(workspaceId: string | undefined, deps: BudgetDeps): Promise<void> {
  const limitUsd = deps.limitUsd !== undefined ? deps.limitUsd : parseDailyLimit(process.env.AI_DAILY_LIMIT_USD);
  if (limitUsd === null) return;
  let spent: number;
  try {
    spent = await (deps.spentTodayUsd ? deps.spentTodayUsd() : spentTodayUsd(workspaceId, deps.now?.()));
  } catch (error) {
    console.warn('Não foi possível conferir o teto diário de IA:', error instanceof Error ? error.name : 'erro desconhecido');
    return;
  }
  if (!checkBudget({ spentTodayUsd: spent, limitUsd }).ok) throw new ApiError(budgetMessage(limitUsd), 429);
}
