// A montagem do que o envio e o texto das peças usam no servidor: os repositórios do Prisma, a marca, a memória do cliente,
// a IA de texto e o teto diário de gasto. As rotas chamam isto; os testes trocam tudo por simulados.
import { IS_CONFIGURED } from '@/lib/ai-clients';
import { assertWithinDailyBudget } from '@/lib/ai/budget-guard';
import { completeText } from '@/lib/ai/complete';
import { brandFromRow } from '@/lib/db-mappers';
import { getPrisma } from '@/lib/prisma';
import type { CopyDeps } from '@/lib/agents/funnel-copy';
import { prismaFunnelRepo, type FunnelRepo } from '@/lib/agents/funnel-repo';
import type { SendDeps } from '@/lib/agents/funnel-send';
import { loadMemoryBlock } from '@/lib/agents/memory-repo';
import { prismaOrderRepo } from '@/lib/agents/order-repo';

export const funnelRepo = (): Promise<FunnelRepo> => prismaFunnelRepo();

export async function sendDeps(): Promise<SendDeps> {
  return { funnels: await funnelRepo(), orders: prismaOrderRepo() };
}

export async function copyDeps(provider: CopyDeps['provider']): Promise<CopyDeps> {
  return {
    funnels: await funnelRepo(),
    complete: completeText,
    provider,
    loadBrand: async (workspaceId) => {
      const row = await getPrisma().brand.findUnique({ where: { workspaceId } });
      return row ? brandFromRow(row) : null;
    },
    loadMemory: loadMemoryBlock,
    assertBudget: (workspaceId) => assertWithinDailyBudget(workspaceId)
  };
}

/** Há alguma IA de texto configurada? */
export const hasTextAi = (): boolean => Object.values(IS_CONFIGURED).some(Boolean);
