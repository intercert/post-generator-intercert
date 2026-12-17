// Leitura dos números da conta para as telas Visão geral e Público. Sem Next e sem Prisma: o repositório entra por
// parâmetro. Nada aqui devolve o token: só a situação da conta (conectada, estado, motivo) e os números.
import type { ActivityView } from '@/lib/activity-view';
import { PERIOD_DAYS, addDays, buildAudience, buildOverview, type AudienceResponse, type OverviewResponse, type PeriodId, type TopPostView } from '@/lib/account-view';
import { saoPauloDay } from '@/lib/publishing/account-insights';
import type { AudienceRow, DailyRow } from '@/lib/publishing/account-insights-types';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';

export interface AccountReadRepo {
  /** A última linha de cada dia entre os dois dias (inclusive). */
  dailyRows(workspaceId: string, igUserId: string, fromDay: string, toDay: string): Promise<DailyRow[]>;
  latestAudience(workspaceId: string, igUserId: string): Promise<AudienceRow | null>;
}

function contaOf(account: StoredAccount | null): OverviewResponse['conta'] {
  if (!account) return { conectada: false, username: null, estado: null, motivo: null };
  return { conectada: true, username: account.username, estado: account.estado, motivo: account.motivo };
}

interface ReadArgs {
  repo: AccountReadRepo;
  accounts: AccountRepo;
  workspaceId: string;
  now?: () => Date;
}

/** A visão geral do período escolhido contra o anterior. `topPosts` entra quando a lista de posts existir. */
export async function readOverview(args: ReadArgs & { period: PeriodId; topPosts?: TopPostView[] | null; atividade?: ActivityView | null }): Promise<OverviewResponse> {
  const { repo, accounts, workspaceId, period } = args;
  const today = saoPauloDay((args.now ?? (() => new Date()))());
  const account = await accounts.find(workspaceId);
  const conta = contaOf(account);
  if (!account) return buildOverview({ conta, rows: [], audience: null, period, today, topPosts: args.topPosts, atividade: args.atividade });

  const from = addDays(today, -2 * PERIOD_DAYS[period]);
  const [rows, audience] = await Promise.all([repo.dailyRows(workspaceId, account.igUserId, from, today), repo.latestAudience(workspaceId, account.igUserId)]);
  return buildOverview({ conta, rows, audience, period, today, topPosts: args.topPosts, atividade: args.atividade });
}

/** O público da conta: a leitura semanal mais recente. */
export async function readAudience(args: ReadArgs): Promise<AudienceResponse> {
  const { repo, accounts, workspaceId } = args;
  const account = await accounts.find(workspaceId);
  const conta = contaOf(account);
  return buildAudience(conta, account ? await repo.latestAudience(workspaceId, account.igUserId) : null);
}
