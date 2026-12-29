// Agendar um post, cancelar o agendamento e o job que publica na hora marcada. A Meta recusa agendar por API para
// este app (teste real, erro 3), então o painel guarda a data e a hora e um job, chamado a cada poucos minutos por um
// agendador do servidor, publica. Sem Next e sem Prisma: tudo entra por parâmetro e os testes não publicam nada.
import { ApiError } from '@/lib/api-error';
import { guardProvider } from '@/lib/publishing/account-health';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import {
  AMBIGUOUS_NOTE,
  CONCURRENT_NOTE,
  KIND_CHANGED_NOTE,
  makeJpeg,
  prepare,
  publicBaseUrl,
  runClaimed,
  usableAccount,
  type DuePublication,
  type PublicationRepo,
  type StuckPublication,
  type Timing
} from '@/lib/publishing/publish';
import { isStoryFormat } from '@/lib/publishing/constants';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';
import type { PublicationView, PublishingProvider } from '@/lib/publishing/types';

/** O agendador roda a cada 5 minutos: um horário mais perto que isso não seria cumprido. */
export const MIN_LEAD_MS = 5 * 60 * 1000;
const MAX_LEAD_MS = 366 * 24 * 60 * 60 * 1000;
/** Passou tanto da hora marcada (agendador parado): não publica fora de hora, falha. */
export const LATE_LIMIT_MS = 6 * 60 * 60 * 1000;
/** Parada em `publicando` por mais que isso: o job consulta a Meta. */
export const STUCK_AFTER_MS = 10 * 60 * 1000;
/** Contêiner ainda em processamento depois disto: desiste. */
export const STUCK_GIVE_UP_MS = 60 * 60 * 1000;
/** Cada rodada espera a Meta por até um minuto por post, então o número por rodada é pequeno. */
export const MAX_DUE_PER_RUN = 5;
export const MAX_STUCK_PER_RUN = 10;

/** O post mudou no meio do agendamento. */
export const CHANGED_NOTE = 'O post deste dia mudou enquanto era agendado. Nada será publicado; confira o post e agende de novo.';
/** Na hora de publicar o post já não está no dia agendado. */
export const GONE_NOTE = 'O post deste dia foi apagado ou mudou de dia depois do agendamento. Nada foi publicado; agende de novo.';

// ---------------------------------------------------------------- agendar e cancelar

export interface ScheduleArgs extends Pick<Timing, 'now'> {
  repo: PublicationRepo;
  accounts: AccountRepo;
  workspaceId: string;
  date: string;
  slot: number;
  /** Horário escolhido (ISO 8601, em UTC ou com fuso). */
  agendarPara: unknown;
  /** O que o dono viu ao aprovar (story ou feed). Se o post do dia for do outro tipo, nada é agendado. */
  story?: boolean;
  env?: Env;
  toJpeg: (png: Uint8Array) => Promise<Uint8Array>;
}

/** Aprova o post do dia e o deixa agendado. Só uma pessoa logada chega aqui (a rota exige a sessão): INV-1. */
export async function schedulePost(args: ScheduleArgs): Promise<PublicationView> {
  const { repo, accounts, workspaceId, date, slot, env, toJpeg } = args;
  const now = (args.now ?? (() => new Date()))();

  const when = typeof args.agendarPara === 'string' ? new Date(args.agendarPara) : null;
  if (!when || Number.isNaN(when.getTime())) throw new ApiError('Escolha a data e a hora de publicação.', 400);
  if (when.getTime() < now.getTime() + MIN_LEAD_MS) {
    throw new ApiError('O horário precisa ser pelo menos 5 minutos no futuro. Para publicar já, use "Aprovar e publicar agora".', 400);
  }
  if (when.getTime() > now.getTime() + MAX_LEAD_MS) throw new ApiError('O horário está longe demais. Escolha uma data dentro de um ano.', 400);

  const { account, post, story, legenda } = await prepare({ repo, accounts, workspaceId, date, slot, story: args.story, env });
  const jpeg = await makeJpeg(toJpeg, post.image);
  const { id } = await repo.create(workspaceId, { date, slot, igUserId: account.igUserId, legenda, story, jpeg, approvedAt: now, agendadaPara: when });

  // Dois pedidos quase juntos: depois de gravar, confere de novo; se vir outro, este desiste
  if (await repo.blocking(workspaceId, date, slot, id)) {
    if (await repo.claim(id, 'agendada')) await repo.markFailed(id, CONCURRENT_NOTE);
    throw new ApiError(CONCURRENT_NOTE, 409);
  }
  // O post pode ter sido apagado ou regravado enquanto a imagem era convertida
  const current = await repo.postOfDay(workspaceId, date, slot);
  if (!current || current.formatId !== post.formatId || current.legenda !== post.legenda || !Buffer.from(current.image).equals(Buffer.from(post.image))) {
    if (await repo.claim(id, 'agendada')) await repo.markFailed(id, CHANGED_NOTE);
    throw new ApiError(CHANGED_NOTE, 409);
  }
  const view = await repo.latestOfDay(workspaceId, date, slot);
  if (!view) throw new ApiError('Não foi possível confirmar o agendamento. Tente de novo.', 500);
  return view;
}

/** Devolve um agendamento a `aprovada`, sem publicar. */
export async function cancelSchedule(repo: PublicationRepo, workspaceId: string, id: string): Promise<PublicationView> {
  const view = await repo.cancelScheduled(workspaceId, id);
  if (!view) throw new ApiError('Só dá para cancelar um agendamento que ainda não foi publicado.', 409);
  return view;
}

// ---------------------------------------------------------------- job

export interface JobArgs extends Timing {
  repo: PublicationRepo;
  accounts: AccountRepo;
  provider: PublishingProvider;
  env?: Env;
}

export interface JobSummary {
  /** Agendadas que o job publicou. */
  publicadas: number;
  /** Agendadas que falharam (a publicação ficou `falhou` com o motivo). */
  falhas: number;
  /** Vencidas que ficaram para a próxima rodada (limite diário da Meta, ou a Meta fora do ar). */
  adiadas: number;
  /** Presas em `publicando` que o job fechou como publicadas ou falhadas. */
  fechadas: number;
  /** Presas que ainda esperam a Meta terminar. */
  aguardando: number;
}

const noop = (): JobSummary => ({ publicadas: 0, falhas: 0, adiadas: 0, fechadas: 0, aguardando: 0 });

/** Conta e token da publicação, ou o motivo de não dar para publicar. */
async function accountFor(accounts: AccountRepo, workspaceId: string, igUserId: string, key: Buffer): Promise<{ account: StoredAccount; token: string }> {
  let account: StoredAccount;
  try {
    account = usableAccount(await accounts.find(workspaceId));
  } catch (error) {
    throw new ApiError(error instanceof ApiError ? error.message : 'Não foi possível ler a conta do Instagram.', 400);
  }
  if (account.igUserId !== igUserId) {
    throw new ApiError('A conta do Instagram conectada mudou depois do agendamento. Agende de novo.', 400);
  }
  return { account, token: decryptToken(account.tokenCifrado, key) };
}

/** Roda uma rodada do job: fecha as presas e publica as agendadas que venceram. Nunca aprova nada (INV-1). */
export async function runScheduledJob(args: JobArgs): Promise<JobSummary> {
  const { repo, env } = args;
  const now = args.now ?? (() => new Date());
  const baseUrl = publicBaseUrl(env);
  const key = readEncryptionKey(env);
  const summary = noop();

  // 1. Presas em `publicando` (E02-REQ-17)
  for (const stuck of await repo.stuck(new Date(now().getTime() - STUCK_AFTER_MS), MAX_STUCK_PER_RUN)) {
    try {
      const outcome = await closeStuck({ ...args, stuck, key });
      if (outcome === 'aguardando') summary.aguardando++;
      else summary.fechadas++;
    } catch (error) {
      if (!(error instanceof ApiError)) console.error('Falha ao fechar uma publicação presa:', error instanceof Error ? error.name : 'erro desconhecido');
      summary.aguardando++;
    }
  }

  // 2. Agendadas que venceram (E02-REQ-13), das mais antigas às mais novas
  for (const due of await repo.due(now(), MAX_DUE_PER_RUN)) {
    try {
      const outcome = await publishDue({ ...args, due, baseUrl, key });
      if (outcome === 'publicada') summary.publicadas++;
      else if (outcome === 'falhou') summary.falhas++;
      else if (outcome === 'adiada') summary.adiadas++;
    } catch (error) {
      if (!(error instanceof ApiError)) console.error('Falha inesperada no job de agendadas:', error instanceof Error ? error.name : 'erro desconhecido');
      summary.falhas++;
    }
  }
  return summary;
}

type DueOutcome = 'publicada' | 'falhou' | 'adiada' | 'ignorada';

async function publishDue(args: JobArgs & { due: DuePublication; baseUrl: string; key: Buffer }): Promise<DueOutcome> {
  const { repo, accounts, env, due, baseUrl, key } = args;
  const now = args.now ?? (() => new Date());

  // Reserva primeiro (agendada -> publicando) só para falhar de forma definitiva; o resto reserva depois de conferir
  const failNow = async (motivo: string): Promise<DueOutcome> => {
    if (!(await repo.claim(due.id, 'agendada'))) return 'ignorada';
    await repo.markFailed(due.id, motivo);
    return 'falhou';
  };

  // Passou muito da hora: não publica fora de hora
  if (now().getTime() - due.agendadaPara.getTime() > LATE_LIMIT_MS) {
    return failNow('Passou da hora marcada e o painel não publicou (o agendador do servidor pode ter ficado parado). Nada foi publicado; agende de novo.');
  }

  // Sem o post no dia (apagado ou movido), a cópia guardada não vai ao ar
  const current = await repo.postOfDay(due.workspaceId, due.date, due.slot);
  if (!current) return failNow(GONE_NOTE);
  // O post do dia virou de outro tipo (story ou feed): a cópia aprovada não vai ao ar
  if (isStoryFormat(current.formatId) !== due.story) return failNow(KIND_CHANGED_NOTE);

  let token: string;
  let igUserId: string;
  let provider: PublishingProvider;
  try {
    const found = await accountFor(accounts, due.workspaceId, due.igUserId, key);
    token = found.token;
    igUserId = found.account.igUserId;
    // Se a Meta recusar o token, a conta é marcada (INV-6)
    provider = guardProvider(args.provider, { accounts, workspaceId: due.workspaceId, account: found.account });
  } catch (error) {
    return failNow(error instanceof ApiError ? error.message : 'Não foi possível ler a conta do Instagram.');
  }

  // Cota diária: se esgotou, fica para a próxima rodada (até passar da hora); erro definitivo da Meta falha
  try {
    const limit = await provider.lerLimite(token, igUserId);
    if (limit.usado >= limit.total) return 'adiada';
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return failNow(error.message);
    return 'adiada';
  }

  if (!(await repo.claim(due.id, 'agendada'))) return 'ignorada'; // cancelada ou pega por outra rodada
  if (await repo.blocking(due.workspaceId, due.date, due.slot, due.id)) {
    await repo.markFailed(due.id, CONCURRENT_NOTE);
    return 'falhou';
  }

  try {
    await runClaimed({
      repo,
      provider,
      env,
      baseUrl,
      token,
      igUserId,
      id: due.id,
      workspaceId: due.workspaceId,
      date: due.date,
      slot: due.slot,
      legenda: due.legenda,
      story: due.story,
      now: args.now,
      sleep: args.sleep,
      pollMs: args.pollMs,
      maxPolls: args.maxPolls
    });
    return 'publicada';
  } catch {
    // runClaimed já deixou a publicação `falhou` com o motivo; o agendado não tenta de novo (E02-REQ-15)
    return 'falhou';
  }
}

type StuckOutcome = 'publicada' | 'falhou' | 'aguardando';

/** Fecha uma publicação parada em `publicando` perguntando à Meta o que houve com o contêiner. */
async function closeStuck(args: JobArgs & { stuck: StuckPublication; key: Buffer }): Promise<StuckOutcome> {
  const { repo, accounts, stuck, key } = args;
  const now = (args.now ?? (() => new Date()))();
  const fail = async (motivo: string): Promise<StuckOutcome> => {
    await repo.markFailed(stuck.id, motivo);
    return 'falhou';
  };

  if (!stuck.creationId) return fail('O painel não chegou a criar o contêiner na Meta; nada foi publicado. Tente de novo.');

  let token: string;
  let provider: PublishingProvider;
  try {
    const found = await accountFor(accounts, stuck.workspaceId, stuck.igUserId, key);
    token = found.token;
    provider = guardProvider(args.provider, { accounts, workspaceId: stuck.workspaceId, account: found.account });
  } catch (error) {
    return fail(`${error instanceof ApiError ? error.message : 'Não foi possível ler a conta.'}${AMBIGUOUS_NOTE}`);
  }

  const { status, detalhe } = await provider.statusConteiner(token, stuck.creationId);
  const publishedAt = now;
  if (status === 'PUBLISHED') {
    await repo.markPublished({ workspaceId: stuck.workspaceId, id: stuck.id, date: stuck.date, slot: stuck.slot, mediaId: null, publishedAt });
    return 'publicada';
  }
  if (status === 'FINISHED') {
    // A Meta só deixa publicar um contêiner uma vez, então publicar aqui não duplica
    try {
      const { mediaId } = await provider.publicarConteiner(token, stuck.igUserId, stuck.creationId);
      await repo.markPublished({ workspaceId: stuck.workspaceId, id: stuck.id, date: stuck.date, slot: stuck.slot, mediaId, publishedAt });
      return 'publicada';
    } catch (error) {
      const base = error instanceof ApiError ? error.message : 'Erro interno ao publicar.';
      return fail(`${base}${error instanceof ApiError && error.status === 400 ? '' : AMBIGUOUS_NOTE}`);
    }
  }
  if (status === 'ERROR' || status === 'EXPIRED') return fail(`A Meta não conseguiu processar a imagem${detalhe ? ` (${detalhe})` : ''}. Nada foi publicado.`);

  // IN_PROGRESS: espera, até desistir
  if (now.getTime() - stuck.updatedAt.getTime() > STUCK_GIVE_UP_MS) {
    return fail('A Meta não terminou de processar a imagem em uma hora. Confira o Instagram antes de tentar de novo.');
  }
  return 'aguardando';
}
