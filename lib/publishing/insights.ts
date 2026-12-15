// Coleta dos números dos posts publicados. Um job chamado a cada poucas horas lê na Meta as métricas de cada post
// dentro da janela de coleta e guarda cada leitura como uma linha nova. Sem Next e sem Prisma: repositório, contas e
// provedor entram por parâmetro, então os testes não usam banco, rede nem chave de API.
import { ApiError } from '@/lib/api-error';
import { INSIGHT_METRICS } from '@/lib/publishing/constants';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';
import type { InsightValues, PublishingProvider } from '@/lib/publishing/types';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Depois de tanto tempo publicado o post não é mais coletado. */
export const WINDOW_MS = 30 * DAY;
/** Na primeira semana a Meta ainda fecha os números: coleta a cada 6 horas. Depois, a cada 24 horas. */
export const EARLY_PERIOD_MS = 7 * DAY;
export const EARLY_INTERVAL_MS = 6 * HOUR;
export const LATE_INTERVAL_MS = 24 * HOUR;
/** O agendador chama de 6 em 6 horas; sem folga, alguns segundos de atraso fariam perder uma rodada. */
export const TOLERANCE_MS = 15 * 60 * 1000;
/** Cada rodada coleta no máximo isto, porque os limites de taxa da Meta para insights não foram verificados. */
export const MAX_PER_RUN = 40;
const CANDIDATE_CAP = 500;

/** Uma publicação `publicada` e a última tentativa de coletá-la (com sucesso ou não). */
export interface InsightCandidate {
  publicationId: string;
  workspaceId: string;
  igUserId: string;
  mediaId: string | null;
  publishedAt: Date;
  lastAttemptAt: Date | null;
}

export interface NewInsight {
  workspaceId: string;
  publicationId: string;
  collectedAt: Date;
  ok: boolean;
  /** Motivo da falha ou aviso de números parciais. */
  motivo: string | null;
  /** Nulo nas coletas que falharam. */
  valores: InsightValues | null;
}

export interface InsightRepo {
  /** Publicações `publicada` desde `since`, de todas as empresas, cada uma com a data da última tentativa. */
  candidates(since: Date, limit: number): Promise<InsightCandidate[]>;
  /** Grava uma coleta como linha nova. */
  record(insight: NewInsight): Promise<void>;
}

export interface InsightsJobArgs {
  repo: InsightRepo;
  accounts: AccountRepo;
  provider: Pick<PublishingProvider, 'lerInsights'>;
  env?: Env;
  now?: () => Date;
}

export interface InsightsSummary {
  /** Coletas gravadas com números. */
  coletadas: number;
  /** Coletas que falharam (a linha ficou com o motivo). */
  falhas: number;
  /** Publicações que não estavam na hora de nova coleta. */
  puladas: number;
  /** Na hora de coletar, mas além do limite desta rodada; ficam para a próxima. */
  adiadas: number;
}

/** Está na hora de coletar este post? Vale a última tentativa, com sucesso ou não (E03-REQ-03, E03-REQ-08). */
export function isDue(candidate: InsightCandidate, now: Date): boolean {
  const age = now.getTime() - candidate.publishedAt.getTime();
  if (age > WINDOW_MS) return false;
  if (!candidate.lastAttemptAt) return true;
  // Sem ID do post não há o que coletar: a falha é registrada uma vez e não se repete
  if (!candidate.mediaId) return false;
  const interval = age < EARLY_PERIOD_MS ? EARLY_INTERVAL_MS : LATE_INTERVAL_MS;
  return now.getTime() - candidate.lastAttemptAt.getTime() >= interval - TOLERANCE_MS;
}

function accountProblem(account: StoredAccount | null, igUserId: string): string | null {
  if (!account) return 'Conecte o Instagram para coletar os números (menu Instagram).';
  if (account.estado === 'vencida' || account.estado === 'revogada') {
    return `A conta do Instagram está ${account.estado}. Reconecte-a no menu Instagram para coletar os números.`;
  }
  if (account.igUserId !== igUserId) {
    return 'A conta do Instagram conectada não é a que publicou este post. Os números só podem ser lidos pela conta que publicou.';
  }
  return null;
}

const NO_NUMBERS = 'A Meta ainda não devolveu números deste post. Eles podem levar até 48 horas para aparecer.';

/** Coleta um post e devolve a linha a gravar. Nunca lança: toda falha vira uma linha `ok=false` com o motivo (INV-4). */
async function collectOne(
  c: InsightCandidate,
  ctx: { accountOf: (workspaceId: string) => Promise<StoredAccount | null>; key: Buffer; provider: InsightsJobArgs['provider']; now: () => Date }
): Promise<NewInsight> {
  const base = { workspaceId: c.workspaceId, publicationId: c.publicationId };
  const fail = (motivo: string): NewInsight => ({ ...base, collectedAt: ctx.now(), ok: false, motivo, valores: null });

  if (!c.mediaId) return fail('O painel não guardou o ID deste post no Instagram, então não dá para ler os números dele.');
  try {
    const account = await ctx.accountOf(c.workspaceId);
    const problem = accountProblem(account, c.igUserId);
    if (problem || !account) return fail(problem ?? 'Conecte o Instagram para coletar os números (menu Instagram).');

    const { valores, aviso } = await ctx.provider.lerInsights(decryptToken(account.tokenCifrado, ctx.key), c.mediaId);
    if (INSIGHT_METRICS.every((m) => valores[m] === null)) return fail(NO_NUMBERS);
    return { ...base, collectedAt: ctx.now(), ok: true, motivo: aviso ?? null, valores };
  } catch (error) {
    if (error instanceof ApiError) return fail(error.message);
    console.error('Falha ao coletar insights:', error instanceof Error ? error.name : 'erro desconhecido');
    return fail('Erro interno ao coletar os números.');
  }
}

/**
 * Uma rodada do job: coleta os posts que estão na hora, os sem tentativa primeiro e depois os de tentativa mais
 * antiga. Cada post usa a conta e o `workspaceId` da própria publicação (INV-3); a falha de um não impede os outros.
 */
export async function runInsightsJob(args: InsightsJobArgs): Promise<InsightsSummary> {
  const { repo, accounts, provider, env } = args;
  const now = args.now ?? (() => new Date());
  const key = readEncryptionKey(env);
  const summary: InsightsSummary = { coletadas: 0, falhas: 0, puladas: 0, adiadas: 0 };

  const start = now();
  const all = await repo.candidates(new Date(start.getTime() - WINDOW_MS), CANDIDATE_CAP);
  const due = all.filter((c) => isDue(c, start));
  summary.puladas = all.length - due.length;
  // Sem tentativa primeiro (0), depois a tentativa mais antiga
  const rank = (c: InsightCandidate) => c.lastAttemptAt?.getTime() ?? 0;
  due.sort((a, b) => rank(a) - rank(b));
  const batch = due.slice(0, MAX_PER_RUN);
  summary.adiadas = due.length - batch.length;

  // Uma leitura da conta por empresa em cada rodada (nada fica guardado entre rodadas)
  const cache = new Map<string, Promise<StoredAccount | null>>();
  const accountOf = (workspaceId: string) => {
    let found = cache.get(workspaceId);
    if (!found) cache.set(workspaceId, (found = accounts.find(workspaceId)));
    return found;
  };

  for (const candidate of batch) {
    const insight = await collectOne(candidate, { accountOf, key, provider, now });
    try {
      await repo.record(insight);
      if (insight.ok) summary.coletadas++;
      else summary.falhas++;
    } catch {
      console.error('Não foi possível gravar a coleta de insights.');
      summary.falhas++;
    }
  }
  return summary;
}
