// Coleta dos números dos stories. A Meta só entrega os números de um story enquanto ele está ativo (24 h), então um
// job chamado a cada 3 horas lista os stories ativos, grava cada um e guarda uma coleta nova de cada (nunca atualiza
// uma coleta antiga). Sem Next e sem Prisma: repositório, contas e provedor entram por parâmetro, então os testes não
// usam banco, rede nem chave de API.
import { ApiError } from '@/lib/api-error';
import { guardProvider, isTokenRefusal } from '@/lib/publishing/account-health';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import type { ListedStoryMedia, StoriesProvider } from '@/lib/publishing/instagram-stories';
import {
  FEW_VIEWERS_MOTIVO,
  STORY_VALUE_KEYS,
  type StoriesRefreshSummary,
  type StoryCollectionView,
  type StoryValues,
  type StoryView
} from '@/lib/publishing/stories-view';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';

const HOUR = 60 * 60 * 1000;
/** Um story vive 24 horas na Meta. */
export const STORY_LIFETIME_MS = 24 * HOUR;
/** O agendador chama de 3 em 3 horas. */
export const COLLECT_INTERVAL_MS = 3 * HOUR;
/** Sem folga, alguns segundos de atraso do cron fariam perder uma rodada. */
export const TOLERANCE_MS = 15 * 60 * 1000;
/** Cada rodada coleta no máximo isto por empresa (limites de taxa da Meta para insights não foram verificados). */
export const MAX_PER_RUN = 30;
/** Pelo botão "Atualizar agora": no máximo isto, e um story tentado há menos de 1 minuto é pulado. */
export const MANUAL_MAX = 30;
export const MANUAL_MIN_GAP_MS = 60 * 1000;
/** A tela lista os stories dos últimos 30 dias. */
export const LIST_WINDOW_MS = 30 * 24 * HOUR;
export const LIST_LIMIT = 200;
const EXCERPT = 120;

const NO_NUMBERS = 'A Meta não devolveu números deste story.';

/** Um story ativo, gravado nesta rodada, e a última tentativa de coletá-lo. */
export interface StoredStory {
  id: string;
  mediaId: string;
  expiraEm: Date;
  lastAttemptAt: Date | null;
}

export interface NewStory extends ListedStoryMedia {
  workspaceId: string;
  igUserId: string;
  expiraEm: Date;
  /** Quando a rodada viu o story na lista. */
  seenAt: Date;
}

export interface NewStoryInsight {
  workspaceId: string;
  storyId: string;
  collectedAt: Date;
  ok: boolean;
  /** Motivo da falha, "poucos espectadores" ou aviso de números que faltaram. */
  motivo: string | null;
  /** Nulo nas coletas sem números. */
  valores: StoryValues | null;
}

export interface StoryRepo {
  /** Empresas com uma conta do Instagram guardada (o job do agendador trata todas). */
  workspaces(): Promise<string[]>;
  /** Grava o story (ou atualiza o que já existe, voltando-o a ativo) e devolve com a data da última tentativa de coleta. */
  saveStory(story: NewStory): Promise<StoredStory>;
  /** Marca como expirados os stories ainda ativos da empresa que não estão na lista da Meta. Devolve quantos. */
  markExpired(workspaceId: string, activeMediaIds: readonly string[]): Promise<number>;
  /** Grava uma coleta como linha nova. */
  record(insight: NewStoryInsight): Promise<void>;
}

export interface StoriesJobArgs {
  repo: StoryRepo;
  accounts: AccountRepo;
  provider: StoriesProvider;
  env?: Env;
  now?: () => Date;
  /** Só esta empresa (botão). O job do agendador não passa: ele trata todas. */
  workspaceId?: string;
  /** Modo do botão: ignora a cadência de 3 h e só pula quem foi tentado há menos de 1 minuto. */
  force?: boolean;
  /** Quantos stories por empresa. Padrão: `MAX_PER_RUN` (job) ou `MANUAL_MAX` (botão). */
  max?: number;
}

/** Está na hora de coletar este story? Vale a última tentativa, com sucesso ou não. */
export function isDue(story: Pick<StoredStory, 'lastAttemptAt' | 'expiraEm'>, now: Date, force = false): boolean {
  if (!story.lastAttemptAt) return true;
  const sinceLast = now.getTime() - story.lastAttemptAt.getTime();
  if (force) return sinceLast >= MANUAL_MIN_GAP_MS;
  return sinceLast >= COLLECT_INTERVAL_MS - TOLERANCE_MS;
}

function accountProblem(account: StoredAccount | null): string | null {
  if (!account) return 'Conecte o Instagram para coletar os stories (Ajustes > Instagram).';
  if (account.estado === 'vencida' || account.estado === 'revogada') {
    return `A conta do Instagram está ${account.estado}. Reconecte-a em Ajustes > Instagram para coletar os stories.`;
  }
  return null;
}

/** Coleta um story e devolve a linha a gravar. Nunca lança para quem chama, exceto a recusa do token (para parar a conta). */
async function collectOne(
  story: StoredStory,
  ctx: { provider: StoriesProvider; token: string; workspaceId: string; now: () => Date }
): Promise<{ insight: NewStoryInsight; refused: boolean; fewViewers: boolean }> {
  const base = { workspaceId: ctx.workspaceId, storyId: story.id };
  const fail = (motivo: string, extra: { refused?: boolean; fewViewers?: boolean } = {}) => ({
    insight: { ...base, collectedAt: ctx.now(), ok: false, motivo, valores: null } satisfies NewStoryInsight,
    refused: extra.refused ?? false,
    fewViewers: extra.fewViewers ?? false
  });
  try {
    const result = await ctx.provider.lerInsightsStory(ctx.token, story.mediaId);
    if (result.tipo === 'poucos-espectadores') return fail(FEW_VIEWERS_MOTIVO, { fewViewers: true });
    if (STORY_VALUE_KEYS.every((k) => result.valores[k] === null)) return fail(result.aviso ?? NO_NUMBERS);
    return { insight: { ...base, collectedAt: ctx.now(), ok: true, motivo: result.aviso ?? null, valores: result.valores }, refused: false, fewViewers: false };
  } catch (error) {
    if (error instanceof ApiError) return fail(error.message, { refused: isTokenRefusal(error) });
    console.error('Falha ao coletar stories:', error instanceof Error ? error.name : 'erro desconhecido');
    return fail('Erro interno ao coletar os números do story.');
  }
}

/**
 * Uma rodada do job. Para cada empresa com conta: lista os stories ativos, grava cada um, marca como expirados os que
 * sumiram da lista e coleta os que estão na hora (os que vencem primeiro vêm antes). Se a Meta recusar o token, a conta
 * é marcada (INV-6) e a coleta daquela empresa para (E10-REQ-11). A falha de uma empresa não impede as outras.
 */
export async function runStoriesJob(args: StoriesJobArgs): Promise<StoriesRefreshSummary> {
  const { repo, accounts, provider, env, force = false } = args;
  const max = args.max ?? (force ? MANUAL_MAX : MAX_PER_RUN);
  const now = args.now ?? (() => new Date());
  const key = readEncryptionKey(env);
  const summary: StoriesRefreshSummary = { listados: 0, coletadas: 0, falhas: 0, poucosEspectadores: 0, puladas: 0, adiadas: 0, expirados: 0, contasComProblema: 0 };

  const workspaces = args.workspaceId ? [args.workspaceId] : await repo.workspaces();
  for (const workspaceId of workspaces) {
    try {
      await runWorkspace({ workspaceId, repo, accounts, provider, key, now, force, max, summary });
    } catch (error) {
      // Uma empresa com problema (conta, Meta fora do ar, banco) não impede as outras
      summary.contasComProblema++;
      if (!(error instanceof ApiError)) console.error('Falha ao coletar os stories de uma empresa:', error instanceof Error ? error.name : 'erro desconhecido');
    }
  }
  return summary;
}

async function runWorkspace(c: {
  workspaceId: string;
  repo: StoryRepo;
  accounts: AccountRepo;
  provider: StoriesProvider;
  key: Buffer;
  now: () => Date;
  force: boolean;
  max: number;
  summary: StoriesRefreshSummary;
}): Promise<void> {
  const { workspaceId, repo, summary } = c;
  const account = await c.accounts.find(workspaceId);
  if (accountProblem(account) || !account) {
    summary.contasComProblema++;
    return;
  }
  // Se a Meta recusar o token, a conta é marcada (INV-6) e o erro sobe
  const provider = guardProvider(c.provider, { accounts: c.accounts, workspaceId, account });
  const token = decryptToken(account.tokenCifrado, c.key);

  const start = c.now();
  let listed: ListedStoryMedia[];
  try {
    listed = await provider.listarStories(token, account.igUserId);
  } catch (error) {
    // Token recusado ou a Meta fora do ar: esta empresa fica para a próxima rodada. Erro inesperado sobe para quem chama.
    if (!(error instanceof ApiError)) throw error;
    summary.contasComProblema++;
    return;
  }
  summary.listados += listed.length;

  const stored: StoredStory[] = [];
  for (const story of listed) {
    stored.push(
      await repo.saveStory({
        ...story,
        workspaceId,
        igUserId: account.igUserId,
        expiraEm: new Date(story.publicadoEm.getTime() + STORY_LIFETIME_MS),
        seenAt: start
      })
    );
  }
  // Só depois de uma listagem que deu certo: lista vazia da Meta quer dizer "nenhum story ativo"
  summary.expirados += await repo.markExpired(workspaceId, listed.map((s) => s.mediaId));

  const due = stored.filter((s) => isDue(s, start, c.force));
  summary.puladas += stored.length - due.length;
  // Os que vencem primeiro vêm antes: a coleta perto do fim das 24 h é a que não se repete
  due.sort((a, b) => a.expiraEm.getTime() - b.expiraEm.getTime());
  const batch = due.slice(0, c.max);
  summary.adiadas += due.length - batch.length;

  for (const story of batch) {
    const { insight, refused, fewViewers } = await collectOne(story, { provider, token, workspaceId, now: c.now });
    try {
      await repo.record(insight);
      if (insight.ok) summary.coletadas++;
      else if (fewViewers) summary.poucosEspectadores++;
      else summary.falhas++;
    } catch {
      console.error('Não foi possível gravar a coleta de stories.');
      summary.falhas++;
    }
    // Token recusado: a conta foi marcada e os demais stories dela esperam a reconexão
    if (refused) {
      summary.contasComProblema++;
      return;
    }
  }
}

// ---------------------------------------------------------------- lista para a tela

/** Uma coleta como o repositório a entrega à lista. */
export interface ListedStoryCollection {
  collectedAt: Date;
  ok: boolean;
  motivo: string | null;
  valores: StoryValues | null;
}

export interface ListedStoryRow {
  id: string;
  tipo: 'imagem' | 'video';
  permalink: string | null;
  miniatura: string | null;
  legenda: string | null;
  publicadoEm: Date;
  expiraEm: Date;
  expirado: boolean;
  /** Da mais antiga à mais recente. */
  coletas: ListedStoryCollection[];
}

export interface StoryListRepo {
  /** Os stories da empresa publicados desde `since` (os mais recentes primeiro), cada um com todas as coletas. */
  list(workspaceId: string, since: Date, limit: number): Promise<ListedStoryRow[]>;
}

function toView(row: ListedStoryRow): StoryView {
  const serie: StoryCollectionView[] = row.coletas.map((c) => ({
    collectedAt: c.collectedAt.toISOString(),
    ok: c.ok,
    motivo: c.motivo,
    valores: c.ok ? c.valores : null
  }));
  const lastOk = [...row.coletas].reverse().find((c) => c.ok && c.valores);
  const last = row.coletas[row.coletas.length - 1];
  return {
    id: row.id,
    tipo: row.tipo,
    permalink: row.permalink,
    miniatura: row.miniatura,
    legenda: row.legenda && row.legenda.length > EXCERPT ? `${row.legenda.slice(0, EXCERPT).trimEnd()}…` : row.legenda,
    publicadoEm: row.publicadoEm.toISOString(),
    expiraEm: row.expiraEm.toISOString(),
    expirado: row.expirado,
    ultima: lastOk && lastOk.valores ? { collectedAt: lastOk.collectedAt.toISOString(), valores: lastOk.valores, aviso: lastOk.motivo } : null,
    tentativa: last ? { collectedAt: last.collectedAt.toISOString(), ok: last.ok, motivo: last.motivo } : null,
    serie
  };
}

/** Os stories da empresa dos últimos 30 dias com os números coletados, no formato da tela (sem ID da mídia nem token). */
export async function listStories(repo: StoryListRepo, workspaceId: string, now: Date = new Date()): Promise<StoryView[]> {
  const rows = await repo.list(workspaceId, new Date(now.getTime() - LIST_WINDOW_MS), LIST_LIMIT);
  return rows.map(toView);
}
