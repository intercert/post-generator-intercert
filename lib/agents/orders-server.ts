// A montagem do que a execução usa no servidor: a IA de texto de verdade, o repositório do Prisma e o que a geração de
// posts já tem para variar o texto. As rotas chamam isto; os testes trocam as peças por simuladas.
import { IS_CONFIGURED, type ProviderId } from '@/lib/ai-clients';
import { completeText } from '@/lib/ai/complete';
import type { ExecutorDeps } from '@/lib/agents/executor';
import { loadMemoryBlock } from '@/lib/agents/memory-repo';
import { prismaOrderRepo, type OrderRepo } from '@/lib/agents/order-repo';
import { FRAMINGS, loadRecentPosts } from '@/lib/generate/variety';

export async function executorDeps(repo: OrderRepo, workspaceId: string, provider: ProviderId): Promise<ExecutorDeps> {
  // A memória do cliente do pedido (só o que o dono deixou ligado); vazia, os prompts ficam como antes
  const memoria = await loadMemoryBlock(workspaceId);
  return {
    repo,
    workspaceId,
    complete: completeText,
    provider,
    configured: IS_CONFIGURED,
    framings: FRAMINGS,
    recentPosts: await loadRecentPosts(),
    ...(memoria ? { memoria } : {})
  };
}

export const orderRepo = (): OrderRepo => prismaOrderRepo();

export const hasTextAi = (): boolean => Object.values(IS_CONFIGURED).some(Boolean);
