// Coleta das mídias da conta (posts de feed, reels e carrosséis, inclusive os publicados fora do painel). Cada rodada
// lista a conta na Meta, grava a lista, liga as mídias às publicações do painel e coleta os números das que estão na
// hora, cada coleta numa linha nova. Sem Next e sem Prisma: repositório, contas e provedor entram por parâmetro, então
// os testes não usam banco, rede nem chave de API. A cadência é a de insights.ts (6 h na primeira semana, 24 h até
// 30 dias) e o limite por rodada protege a taxa da Meta.
import { ApiError } from '@/lib/api-error';
import { guardProvider, isTokenRefusal } from '@/lib/publishing/account-health';
import {
  EARLY_INTERVAL_MS,
  EARLY_PERIOD_MS,
  LATE_INTERVAL_MS,
  MANUAL_MAX,
  MANUAL_MIN_GAP_MS,
  MAX_PER_RUN,
  TOLERANCE_MS,
  WINDOW_MS
} from '@/lib/publishing/insights';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { ACCESS_CODES, MetaRefusal } from '@/lib/publishing/meta-call';
import type { ListedMedia, MediaProvider, MediaTipo, MediaValues } from '@/lib/publishing/media-types';
import type { MediaPostView } from '@/lib/publishing/media-view';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';

const CANDIDATE_CAP = 500;
/** A tela lista as mídias mais recentes até este número (o mesmo da lista da Meta). */
export const MEDIA_LIST_LIMIT = 200;
const EXCERPT = 200;

/** Uma mídia salva e a última tentativa de coletá-la (com sucesso ou não). */
export interface MediaCandidate {
  /** Linha do painel (não o ID da Meta). */
  id: string;
  workspaceId: string;
  igUserId: string;
  mediaId: string;
  tipo: MediaTipo;
  publishedAt: Date;
  lastAttemptAt: Date | null;
}

export interface NewMediaInsight {
  workspaceId: string;
  mediaRowId: string;
  collectedAt: Date;
  ok: boolean;
  /** Motivo da falha ou aviso de números parciais. */
  motivo: string | null;
  /** Nulo nas coletas que falharam. */
  valores: MediaValues | null;
}

/** Uma mídia da lista da Meta com o vínculo à publicação do painel, se houver. */
export interface MediaUpsert extends ListedMedia {
  publicationId: string | null;
}

export interface MediaRepo {
  /** Empresas com conta do Instagram conectada (o job percorre todas). */
  workspacesWithAccount(): Promise<string[]>;
  /** Publicações `publicada` da empresa cujo `mediaId` está na lista: mediaId da Meta -> id da publicação. */
  findPublications(workspaceId: string, mediaIds: string[]): Promise<Map<string, string>>;
  /** Grava ou atualiza (por empresa + mediaId) cada mídia listada. O vínculo só muda quando vem preenchido. */
  upsertMany(workspaceId: string, igUserId: string, items: MediaUpsert[], seenAt: Date): Promise<void>;
  /** Mídias da empresa publicadas desde `since`, cada uma com a data da última tentativa. */
  candidates(workspaceId: string, since: Date, limit: number): Promise<MediaCandidate[]>;
  /** Grava uma coleta como linha nova. */
  record(insight: NewMediaInsight): Promise<void>;
}

export interface MediaJobArgs {
  repo: MediaRepo;
  accounts: AccountRepo;
  provider: MediaProvider;
  env?: Env;
  now?: () => Date;
  /** Só esta empresa. O job do agendador não passa: ele trata todas as que têm conta. */
  workspaceId?: string;
  /** Modo do botão: ignora a cadência de 6 h e só pula quem foi tentado há menos de 1 minuto. */
  force?: boolean;
  /** Quantas mídias por rodada. Padrão: `MAX_PER_RUN` (job) ou `MANUAL_MAX` (botão). */
  max?: number;
}

export interface MediaSummary {
  /** Contas tratadas nesta rodada. */
  contas: number;
  /** Contas com token recusado ou já vencida: a coleta delas parou. */
  contasRecusadas: number;
  /** Mídias que a Meta listou. */
  listadas: number;
  /** Contas cuja lista a Meta não devolveu (por erro que não é de token). */
  listagemFalhou: number;
  /** Coletas gravadas com números. */
  coletadas: number;
  /** Coletas que ficaram sem números (a linha tem o motivo). */
  falhas: number;
  /** Mídias que não estavam na hora de nova coleta. */
  puladas: number;
  /** Na hora de coletar, mas além do limite desta rodada; ficam para a próxima. */
  adiadas: number;
}

/** Está na hora de coletar esta mídia? Vale a última tentativa, com sucesso ou não. */
export function isMediaDue(candidate: MediaCandidate, now: Date, force = false): boolean {
  const age = now.getTime() - candidate.publishedAt.getTime();
  if (age > WINDOW_MS) return false;
  if (!candidate.lastAttemptAt) return true;
  const sinceLast = now.getTime() - candidate.lastAttemptAt.getTime();
  if (force) return sinceLast >= MANUAL_MIN_GAP_MS;
  const interval = age < EARLY_PERIOD_MS ? EARLY_INTERVAL_MS : LATE_INTERVAL_MS;
  return sinceLast >= interval - TOLERANCE_MS;
}

export function hasNoNumbers(values: MediaValues): boolean {
  return Object.values(values).every((v) => v === null);
}

const NO_NUMBERS = 'Sem números: a Meta ainda não devolveu números desta mídia. Eles podem levar até 48 horas para aparecer.';
const NO_NUMBERS_CAROUSEL = 'Sem números: a Meta não devolve números para este carrossel.';

interface Collected {
  insight: NewMediaInsight;
  /** A Meta recusou o token: a conta foi marcada e a coleta dela para. */
  tokenRefused: boolean;
}

/** Coleta uma mídia e devolve a linha a gravar. Nunca lança: toda falha vira uma linha `ok=false` com o motivo. */
async function collectOne(c: MediaCandidate, provider: MediaProvider, token: string, now: () => Date): Promise<Collected> {
  const base = { workspaceId: c.workspaceId, mediaRowId: c.id };
  const fail = (motivo: string, tokenRefused = false): Collected => ({ insight: { ...base, collectedAt: now(), ok: false, motivo, valores: null }, tokenRefused });
  try {
    const { valores, aviso } = await provider.lerInsightsMidia(token, c.mediaId, c.tipo);
    if (hasNoNumbers(valores)) return fail(c.tipo === 'CAROUSEL' ? NO_NUMBERS_CAROUSEL : NO_NUMBERS);
    return { insight: { ...base, collectedAt: now(), ok: true, motivo: aviso ?? null, valores }, tokenRefused: false };
  } catch (error) {
    if (isTokenRefusal(error)) return fail(error.message, true);
    // Recusa sobre as métricas (não de acesso) de um carrossel: a doc da Meta não lista insights para ele
    if (error instanceof MetaRefusal && c.tipo === 'CAROUSEL' && !(error.code !== undefined && ACCESS_CODES.includes(error.code))) {
      return fail(`${NO_NUMBERS_CAROUSEL} ${error.message}`);
    }
    if (error instanceof ApiError) return fail(error.message);
    console.error('Falha ao coletar números de uma mídia:', error instanceof Error ? error.name : 'erro desconhecido');
    return fail('Erro interno ao coletar os números.');
  }
}

function accountProblem(account: StoredAccount): string | null {
  return account.estado === 'vencida' || account.estado === 'revogada' ? account.estado : null;
}

/**
 * Uma rodada: para cada empresa com conta, lista as mídias, grava e liga às publicações do painel, e coleta as que
 * estão na hora (sem tentativa primeiro, depois a tentativa mais antiga), até o limite da rodada. Cada empresa usa a
 * própria conta e o próprio `workspaceId` (INV-3); token recusado marca a conta e para a coleta dela (INV-6).
 */
export async function runMediaJob(args: MediaJobArgs): Promise<MediaSummary> {
  const { repo, accounts, provider, env, workspaceId, force = false } = args;
  const max = args.max ?? (force ? MANUAL_MAX : MAX_PER_RUN);
  const now = args.now ?? (() => new Date());
  const key = readEncryptionKey(env);
  const summary: MediaSummary = { contas: 0, contasRecusadas: 0, listadas: 0, listagemFalhou: 0, coletadas: 0, falhas: 0, puladas: 0, adiadas: 0 };

  const workspaces = workspaceId ? [workspaceId] : await repo.workspacesWithAccount();
  let budget = max;

  for (const ws of workspaces) {
    try {
      budget = await runWorkspace(ws, { repo, accounts, provider, key, now, force, budget, summary });
    } catch (error) {
      // Uma empresa com problema (banco, chave de outra época) não impede as outras
      console.error('Não foi possível coletar as mídias de uma empresa:', error instanceof Error ? error.name : 'erro desconhecido');
      summary.falhas++;
    }
  }
  return summary;
}

async function runWorkspace(
  ws: string,
  ctx: { repo: MediaRepo; accounts: AccountRepo; provider: MediaProvider; key: Buffer; now: () => Date; force: boolean; budget: number; summary: MediaSummary }
): Promise<number> {
  const { repo, accounts, key, now, force, summary } = ctx;
  const account = await accounts.find(ws);
  if (!account) return ctx.budget;
  if (accountProblem(account)) {
    summary.contasRecusadas++;
    return ctx.budget;
  }
  summary.contas++;

  const token = decryptToken(account.tokenCifrado, key);
  // Se a Meta recusar o token em qualquer chamada, a conta é marcada (INV-6)
  const provider = guardProvider(ctx.provider, { accounts, workspaceId: ws, account });

  // 1. Lista a conta e grava
  try {
    const listing = await provider.listarMidias(token, account.igUserId);
    const links = await repo.findPublications(ws, listing.midias.map((m) => m.mediaId));
    await repo.upsertMany(ws, account.igUserId, listing.midias.map((m) => ({ ...m, publicationId: links.get(m.mediaId) ?? null })), now());
    summary.listadas += listing.midias.length;
  } catch (error) {
    if (isTokenRefusal(error)) {
      summary.contasRecusadas++;
      return ctx.budget;
    }
    // Sem a lista nova, ainda dá para coletar as mídias já guardadas
    summary.listagemFalhou++;
    if (!(error instanceof ApiError)) console.error('Falha ao listar as mídias da conta:', error instanceof Error ? error.name : 'erro desconhecido', (error as { code?: unknown })?.code ?? '');
  }

  // 2. Coleta as mídias que estão na hora, só as da conta conectada agora (o token só lê as mídias dela)
  const start = now();
  const all = (await repo.candidates(ws, new Date(start.getTime() - WINDOW_MS), CANDIDATE_CAP)).filter((c) => c.igUserId === account.igUserId);
  const due = all.filter((c) => isMediaDue(c, start, force));
  summary.puladas += all.length - due.length;
  const rank = (c: MediaCandidate) => c.lastAttemptAt?.getTime() ?? 0;
  due.sort((a, b) => rank(a) - rank(b));
  const batch = due.slice(0, Math.max(ctx.budget, 0));
  summary.adiadas += due.length - batch.length;

  let used = 0;
  for (const candidate of batch) {
    used++;
    const { insight, tokenRefused } = await collectOne(candidate, provider, token, now);
    try {
      await repo.record(insight);
      if (insight.ok) summary.coletadas++;
      else summary.falhas++;
    } catch {
      console.error('Não foi possível gravar a coleta de uma mídia.');
      summary.falhas++;
    }
    if (tokenRefused) {
      // A conta foi marcada: o resto dela espera a reconexão
      summary.contasRecusadas++;
      summary.adiadas += batch.length - used;
      break;
    }
  }
  return ctx.budget - used;
}

// ---------------------------------------------------------------- lista para a tela

/** Uma coleta como o repositório a entrega à lista. */
export interface ListedMediaInsight {
  collectedAt: Date;
  ok: boolean;
  motivo: string | null;
  /** Nulo nas coletas que falharam. */
  valores: MediaValues | null;
}

export interface ListedMediaRow {
  id: string;
  tipo: MediaTipo;
  publishedAt: Date;
  legenda: string | null;
  permalink: string | null;
  thumbnailUrl: string | null;
  publicationId: string | null;
  likeCount?: number | null;
  commentCount?: number | null;
  lastOk: ListedMediaInsight | null;
  lastAttempt: ListedMediaInsight | null;
  /** Coletas com números, da mais antiga à mais nova. */
  serie: Array<{ collectedAt: Date; reach: number | null; totalInteractions: number | null }>;
}

export interface MediaListRepo {
  /** As mídias mais recentes da empresa, com a última coleta boa, a última tentativa e a série de coletas. */
  list(workspaceId: string, limit: number): Promise<ListedMediaRow[]>;
}

/** As mídias da empresa com os últimos números, no formato que a tela recebe (sem ID da Meta, sem token). */
export async function listMedia(repo: MediaListRepo, workspaceId: string): Promise<MediaPostView[]> {
  const rows = await repo.list(workspaceId, MEDIA_LIST_LIMIT);
  return rows.map((r) => {
    const legenda = r.legenda ?? '';
    return {
      id: r.id,
      tipo: r.tipo,
      origem: r.publicationId ? 'painel' : 'instagram',
      publishedAt: r.publishedAt.toISOString(),
      legenda: legenda.length > EXCERPT ? `${legenda.slice(0, EXCERPT).trimEnd()}…` : legenda,
      permalink: r.permalink,
      thumbnail: r.thumbnailUrl,
      contagens: { likes: r.likeCount ?? null, comments: r.commentCount ?? null },
      ultima: r.lastOk?.valores ? { collectedAt: r.lastOk.collectedAt.toISOString(), valores: r.lastOk.valores, aviso: r.lastOk.motivo } : null,
      tentativa: r.lastAttempt ? { collectedAt: r.lastAttempt.collectedAt.toISOString(), ok: r.lastAttempt.ok, motivo: r.lastAttempt.motivo } : null,
      serie: r.serie.map((p) => ({ collectedAt: p.collectedAt.toISOString(), reach: p.reach, interactions: p.totalInteractions }))
    };
  });
}
