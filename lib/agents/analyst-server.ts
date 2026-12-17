// O que o Analista lê do banco da empresa (servidor): a Visão geral do período (a mesma que a tela mostra) e os posts já
// coletados. SÓ leitura e só dados que o painel já guardou: nenhuma chamada à Meta. Nada daqui devolve o token.
import { ApiError } from '@/lib/api-error';
import type { PeriodId } from '@/lib/account-view';
import { saoPauloDay } from '@/lib/publishing/account-insights';
import { prismaAccountInsightRepo } from '@/lib/publishing/account-insight-repo';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { readOverview } from '@/lib/publishing/account-read';
import { listMedia } from '@/lib/publishing/media-insights';
import { prismaMediaRepo } from '@/lib/publishing/media-repo';
import { buildFacts, type FactsBundle } from '@/lib/agents/analyst-facts';

/** Lê a conta e os posts da empresa e monta os fatos do período. Conta desconectada vira 409 em português. */
export async function loadAnalystFacts(workspaceId: string, period: PeriodId, now: Date = new Date()): Promise<FactsBundle> {
  const [overview, posts] = await Promise.all([
    readOverview({ repo: prismaAccountInsightRepo(), accounts: prismaAccountRepo(), workspaceId, period, now: () => now }),
    listMedia(prismaMediaRepo(), workspaceId)
  ]);
  if (!overview.conta.conectada) throw new ApiError('Conecte o Instagram para o Analista ler os números da conta.', 409);
  return buildFacts({ overview, posts, today: saoPauloDay(now) });
}
