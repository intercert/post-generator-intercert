// Recusa novos pedidos de IA quando o teto diário de gasto (AI_DAILY_LIMIT_USD) já foi alcançado. A conta é feita por
// `budget.ts`; aqui só ficam a leitura do ambiente, a soma do dia no banco e o erro 429. Sem o teto configurado, não toca no banco.
import { ApiError } from '@/lib/api-error';
import { budgetMessage, checkBudget, parseDailyLimit, startOfDaySaoPaulo } from '@/lib/ai/budget';
import { fromMicroUsd } from '@/lib/ai/pricing';

export interface BudgetDeps {
  /** O teto em US$ (null = sem teto). Padrão: AI_DAILY_LIMIT_USD. */
  limitUsd?: number | null;
  /** Quanto já foi gasto hoje em US$. Padrão: soma de `AiUsage` do dia de São Paulo. */
  spentTodayUsd?: () => Promise<number>;
  now?: () => Date;
}

/** Gasto estimado de hoje (dia de São Paulo) da empresa, em US$. Chamadas sem custo estimado não entram. */
export async function spentTodayUsd(workspaceId: string | undefined, now: Date = new Date()): Promise<number> {
  const id = workspaceId ?? (await (await import('@/lib/db')).currentWorkspaceId());
  const { getPrisma } = await import('@/lib/prisma');
  const sum = await getPrisma().aiUsage.aggregate({
    where: { workspaceId: id, createdAt: { gte: startOfDaySaoPaulo(now) } },
    _sum: { costMicroUsd: true }
  });
  return fromMicroUsd(sum._sum.costMicroUsd ?? 0);
}

/** Lança ApiError 429 quando o teto do dia passou. Se não der para ler o gasto, deixa passar: o teto é proteção, não trava. */
export async function assertWithinDailyBudget(workspaceId?: string, deps: BudgetDeps = {}): Promise<void> {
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
