// Coleta dos números da CONTA do Instagram: um job diário (números de cada dia) e um semanal (público e horários).
// Cada coleta é uma linha nova; nada é atualizado (E09-REQ-06). Sem Next e sem Prisma: repositório, contas e provedor
// entram por parâmetro, então os testes não usam banco, rede nem chave de API. Copia o padrão de insights.ts.
import { guardProvider, isTokenRefusal } from '@/lib/publishing/account-health';
import { INSIGHTS_PERMISSION_WARNING } from '@/lib/account-view';
import { ACCESS_CODES, isPermissionGap, MetaRefusal } from '@/lib/publishing/meta-call';
import { refusedDailyWarning, type AccountInsightsProvider } from '@/lib/publishing/instagram-account-insights';
import type { AudienceData, DailyKey, DailyValues } from '@/lib/publishing/account-insights-types';
import { EMPTY_DAILY } from '@/lib/publishing/account-insights-types';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
/** Quantos dias para trás o job olha; é também o máximo que a Meta aceita por chamada de série. */
export const WINDOW_DAYS = 30;
/** O dia fica "provisório" (a Meta ainda ajusta) até 48 horas depois de acabar. */
export const PROVISIONAL_MS = 48 * HOUR;
/** Um dia provisório só é coletado de novo se a última leitura tem mais que isto (botão: 1 minuto). */
export const REDO_GAP_MS = 6 * HOUR;
export const MANUAL_GAP_MS = 60 * 1000;
/** O público é lido uma vez por semana (com folga para o atraso do agendador). */
export const AUDIENCE_INTERVAL_MS = 7 * DAY - 6 * HOUR;
/** No botão da tela, o público só é lido de novo se a última leitura tem mais que isto. */
export const AUDIENCE_MANUAL_INTERVAL_MS = 24 * HOUR;
/** Abaixo disto a Meta não entrega demografia nem horários (E09). */
export const MIN_FOLLOWERS_FOR_AUDIENCE = 100;
/** São Paulo fica em UTC-3 o ano todo. */
const SAO_PAULO_OFFSET_MS = 3 * HOUR;

// ---------------------------------------------------------------- datas

/** O dia (YYYY-MM-DD) de São Paulo em que `date` cai. */
export function saoPauloDay(date: Date): string {
  return new Date(date.getTime() - SAO_PAULO_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}

/** O instante em que o dia (de São Paulo) termina. */
export function dayEnd(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1) + SAO_PAULO_OFFSET_MS);
}

/** Os dias que o job diário olha: do 30º dia atrás até ontem (hoje ainda não acabou). Do mais antigo ao mais novo. */
export function windowDays(now: Date): string[] {
  const last = addDays(saoPauloDay(now), -1);
  return Array.from({ length: WINDOW_DAYS }, (_, i) => addDays(last, i - (WINDOW_DAYS - 1)));
}

// ---------------------------------------------------------------- contratos

export interface NewDailyRow extends DailyValues {
  workspaceId: string;
  igUserId: string;
  day: string;
  collectedAt: Date;
  provisional: boolean;
  followersCount: number | null;
  motivo: string | null;
}

export interface NewAudienceRow extends AudienceData {
  workspaceId: string;
  igUserId: string;
  collectedAt: Date;
  motivo: string | null;
}

export interface AccountInsightRepo {
  /** Empresas com conta do Instagram conectada (só a pedida, se vier `workspaceId`). */
  workspaces(workspaceId?: string): Promise<string[]>;
  /** A última linha de cada um destes dias (se houver). */
  lastDays(workspaceId: string, igUserId: string, days: string[]): Promise<Map<string, { collectedAt: Date; provisional: boolean }>>;
  recordDay(row: NewDailyRow): Promise<void>;
  /** Quando foi a última leitura do público desta empresa. */
  lastAudienceAt(workspaceId: string, igUserId: string): Promise<Date | null>;
  recordAudience(row: NewAudienceRow): Promise<void>;
}

export interface AccountJobArgs {
  repo: AccountInsightRepo;
  accounts: AccountRepo;
  provider: AccountInsightsProvider;
  env?: Env;
  now?: () => Date;
  /** Só esta empresa (botão da tela). O job do agendador não passa: ele trata todas. */
  workspaceId?: string;
  /** Modo do botão: aceita coletar de novo com intervalos curtos. */
  force?: boolean;
}

export interface AccountJobSummary {
  /** Contas coletadas até o fim. */
  contas: number;
  /** Contas puladas: sem conta conectada, token vencido ou revogado. */
  puladas: number;
  /** Contas em que a coleta parou por erro (token recusado, rede...). */
  falhas: number;
  /** Linhas gravadas (dias no job diário, leituras no semanal). */
  gravadas: number;
}

// ---------------------------------------------------------------- comum

function accountProblem(account: StoredAccount | null): boolean {
  return !account || account.estado === 'vencida' || account.estado === 'revogada';
}

/** Roda `work` com o provedor guardado (INV-6) para cada empresa; a falha de uma não impede as outras. */
async function eachAccount(
  args: AccountJobArgs,
  work: (ctx: { workspaceId: string; account: StoredAccount; provider: AccountInsightsProvider; token: string; now: Date }) => Promise<number>
): Promise<AccountJobSummary> {
  const { repo, accounts, provider, env, workspaceId } = args;
  const now = args.now ?? (() => new Date());
  const key = readEncryptionKey(env);
  const summary: AccountJobSummary = { contas: 0, puladas: 0, falhas: 0, gravadas: 0 };

  for (const id of await repo.workspaces(workspaceId)) {
    try {
      const account = await accounts.find(id);
      if (!account || accountProblem(account)) {
        summary.puladas++;
        continue;
      }
      const guarded = guardProvider(provider, { accounts, workspaceId: id, account });
      summary.gravadas += await work({ workspaceId: id, account, provider: guarded, token: decryptToken(account.tokenCifrado, key), now: now() });
      summary.contas++;
    } catch (error) {
      summary.falhas++;
      // Token recusado: a conta já foi marcada pelo guardProvider; só não repete o erro no log
      if (isTokenRefusal(error)) continue;
      console.error('Falha ao coletar a conta do Instagram:', error instanceof Error ? error.name : 'erro desconhecido', (error as { code?: unknown })?.code ?? '');
    }
  }
  return summary;
}

/** Recusa só da métrica (não do token): vira aviso em vez de parar a coleta. */
function softRefusal(error: unknown): error is MetaRefusal {
  return error instanceof MetaRefusal && !(error.code !== undefined && ACCESS_CODES.includes(error.code));
}

// ---------------------------------------------------------------- job diário

/** Os dias a coletar: sem linha, ou provisórios cuja última leitura já tem idade para ser refeita. */
export function daysDue(
  days: string[],
  last: Map<string, { collectedAt: Date; provisional: boolean }>,
  now: Date,
  force: boolean
): string[] {
  const gap = force ? MANUAL_GAP_MS : REDO_GAP_MS;
  return days.filter((day) => {
    const row = last.get(day);
    if (!row) return true;
    return row.provisional && now.getTime() - row.collectedAt.getTime() >= gap;
  });
}

/**
 * Uma rodada diária: para cada conta, coleta os dias da janela de 30 dias que faltam (na primeira vez, os 30; depois,
 * ontem e os provisórios). Cada dia vira uma linha nova. Métrica recusada vira aviso na linha; token recusado marca a
 * conta e para a coleta dela (E09-REQ-09, E09-REQ-10).
 */
export async function runAccountDailyJob(args: AccountJobArgs): Promise<AccountJobSummary> {
  const { repo } = args;
  const force = args.force ?? false;
  return eachAccount(args, async ({ workspaceId, account, provider, token, now }) => {
    const days = windowDays(now);
    const due = daysDue(days, await repo.lastDays(workspaceId, account.igUserId, days), now, force);
    if (due.length === 0) return 0;

    const avisos: string[] = [];
    let followersCount: number | null = null;
    try {
      followersCount = await provider.lerSeguidores(token, account.igUserId);
    } catch (error) {
      if (!softRefusal(error)) throw error;
      avisos.push('Sem dado do total de seguidores: a Meta recusou o pedido.');
    }

    // Uma chamada de série para os seguidores novos de todos os dias pendentes
    let newFollowers: Record<string, number> = {};
    let newFollowersRefused = false;
    try {
      newFollowers = await provider.lerNovosSeguidores(token, account.igUserId, due[0], due[due.length - 1]);
    } catch (error) {
      if (isPermissionGap(error)) {
        // O token vale, mas não tem a permissão de insights: não adianta pedir cada métrica. Grava só o total de
        // seguidores no dia mais recente (os outros dias ficam sem linha e são coletados quando a permissão chegar).
        const lastDay = days[days.length - 1];
        if (!due.includes(lastDay)) return 0;
        await repo.recordDay({
          ...EMPTY_DAILY,
          workspaceId,
          igUserId: account.igUserId,
          day: lastDay,
          collectedAt: now,
          provisional: now.getTime() - dayEnd(lastDay).getTime() < PROVISIONAL_MS,
          followersCount,
          motivo: [...avisos, INSIGHTS_PERMISSION_WARNING].join(' ')
        });
        return 1;
      }
      if (!softRefusal(error)) throw error;
      newFollowersRefused = true;
    }

    const refused = new Set<DailyKey>();
    let recorded = 0;
    for (const day of due) {
      const reading = await provider.lerDia(token, account.igUserId, day, refused);
      for (const key of reading.recusadas) refused.add(key);
      const valores: DailyValues = { ...EMPTY_DAILY, ...reading.valores, newFollowers: newFollowers[day] ?? null };
      // Os dias ignorados por já terem sido recusados antes continuam no aviso de cada linha
      const warnings = [
        ...avisos,
        refusedDailyWarning([...refused]),
        newFollowersRefused ? 'Sem dado de seguidores novos: a Meta recusou o pedido.' : null
      ].filter((w): w is string => Boolean(w));
      const collectedAt = now;
      await repo.recordDay({
        ...valores,
        workspaceId,
        igUserId: account.igUserId,
        day,
        collectedAt,
        provisional: collectedAt.getTime() - dayEnd(day).getTime() < PROVISIONAL_MS,
        // O total de seguidores é o de agora: só o dia mais recente o leva
        followersCount: day === days[days.length - 1] ? followersCount : null,
        motivo: warnings.length > 0 ? warnings.join(' ') : null
      });
      recorded++;
    }
    return recorded;
  });
}

// ---------------------------------------------------------------- job semanal

/**
 * Uma rodada semanal: lê o público (idade, gênero, cidades, países, engajados) e os seguidores online por hora, e grava
 * uma linha nova. Conta com menos de 100 seguidores não tem demografia na Meta: a linha leva só o total de seguidores
 * e o motivo (E09-REQ-11 a E09-REQ-13).
 */
export async function runAudienceJob(args: AccountJobArgs): Promise<AccountJobSummary> {
  const { repo } = args;
  const force = args.force ?? false;
  return eachAccount(args, async ({ workspaceId, account, provider, token, now }) => {
    const last = await repo.lastAudienceAt(workspaceId, account.igUserId);
    const interval = force ? AUDIENCE_MANUAL_INTERVAL_MS : AUDIENCE_INTERVAL_MS;
    if (last && now.getTime() - last.getTime() < interval) return 0;

    let followersCount: number | null = null;
    const avisos: string[] = [];
    try {
      followersCount = await provider.lerSeguidores(token, account.igUserId);
    } catch (error) {
      if (!softRefusal(error)) throw error;
      avisos.push('Sem dado do total de seguidores: a Meta recusou o pedido.');
    }

    const empty = { ageGender: null, cities: null, countries: null, engaged: null, online: null };
    if (followersCount !== null && followersCount < MIN_FOLLOWERS_FOR_AUDIENCE) {
      avisos.push(`A conta tem ${followersCount} seguidores. A Meta só entrega idade, cidade, país, gênero e horários de contas com ${MIN_FOLLOWERS_FOR_AUDIENCE} seguidores ou mais.`);
      await repo.recordAudience({ ...empty, workspaceId, igUserId: account.igUserId, collectedAt: now, followersCount, motivo: avisos.join(' ') });
      return 1;
    }

    let reading: Awaited<ReturnType<typeof provider.lerPublico>>;
    try {
      reading = await provider.lerPublico(token, account.igUserId);
    } catch (error) {
      if (!isPermissionGap(error)) throw error;
      await repo.recordAudience({ ...empty, workspaceId, igUserId: account.igUserId, collectedAt: now, followersCount, motivo: [...avisos, INSIGHTS_PERMISSION_WARNING].join(' ') });
      return 1;
    }
    const { avisos: audienceWarnings, ...data } = reading;
    const all = [...avisos, ...audienceWarnings];
    await repo.recordAudience({
      ...data,
      workspaceId,
      igUserId: account.igUserId,
      collectedAt: now,
      followersCount,
      motivo: all.length > 0 ? all.join(' ') : null
    });
    return 1;
  });
}
