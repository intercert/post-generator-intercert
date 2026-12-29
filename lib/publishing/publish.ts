// Publicar um post no Instagram: aprovar e publicar agora (2.1), e o núcleo que o job de agendados reaproveita (2.2).
// Sem Next e sem Prisma: repositórios, provedor, conversão de imagem e espera entram por parâmetro, então os testes
// rodam sem banco, sem rede e sem publicar nada de verdade.
import { ApiError } from '@/lib/api-error';
import { guardProvider } from '@/lib/publishing/account-health';
import { MetaRefusal } from '@/lib/publishing/meta-call';
import { CAPTION_LIMIT, PLACEHOLDER_IMAGE_PROVIDER, PUBLISHABLE_FORMATS, UNPUBLISHABLE_FORMAT, isStoryFormat } from '@/lib/publishing/constants';
import { mediaPath, signMediaToken } from '@/lib/publishing/media-token';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';
import type { PublicationEstado, PublicationView, PublishingProvider } from '@/lib/publishing/types';

const POLL_INTERVAL_MS = 2000;
const MAX_POLLS = 30;
// A Meta às vezes diz que o contêiner está pronto e ainda recusa publicar (9007, "Media ID is not available"): nada
// foi ao ar, então dá para esperar e pedir de novo
const NOT_READY_CODE = 9007;
const NOT_READY_WAITS_MS = [3000, 5000, 10000, 15000, 20000];
export const AMBIGUOUS_NOTE = ' Confira no Instagram se o post foi publicado antes de tentar de novo.';

export interface DayPost {
  formatId: string;
  legenda: string;
  image: Uint8Array;
  /** Quem gerou a imagem; posts antigos podem ter a foto padrão que o painel usava quando as IAs falhavam. */
  imageProvider: string;
  /** O post é a capa de um carrossel: publicar só a capa não é permitido. */
  carousel?: boolean;
}

/** Publicação agendada cuja hora chegou. */
export interface DuePublication {
  id: string;
  workspaceId: string;
  date: string;
  slot: number;
  igUserId: string;
  legenda: string;
  agendadaPara: Date;
  creationId: string | null;
  story: boolean;
}

/** Publicação parada em `publicando` por tempo demais. */
export interface StuckPublication {
  id: string;
  workspaceId: string;
  date: string;
  slot: number;
  igUserId: string;
  creationId: string | null;
  updatedAt: Date;
}

export interface PublicationRepo {
  postOfDay(workspaceId: string, date: string, slot: number): Promise<DayPost | null>;
  /** Estado da publicação que impede outra deste post (`publicando`, `publicada` ou `agendada`), ou null. `exceptId` a ignora. */
  blocking(workspaceId: string, date: string, slot: number, exceptId?: string): Promise<PublicationEstado | null>;
  /** Com `agendadaPara` a publicação nasce `agendada`; sem ele, `aprovada`. */
  create(
    workspaceId: string,
    data: { date: string; slot: number; igUserId: string; legenda: string; story: boolean; jpeg: Uint8Array; approvedAt: Date; agendadaPara?: Date }
  ): Promise<{ id: string }>;
  /** Passa `from` (padrão `aprovada`) para `publicando` de forma atômica. false quando outro pedido já a pegou. */
  claim(id: string, from?: 'aprovada' | 'agendada'): Promise<boolean>;
  saveCreationId(id: string, creationId: string): Promise<void>;
  /** Marca `publicada` e o item do calendário como `postado`, na mesma transação. `mediaId` é null quando a Meta não o informa. */
  markPublished(args: { workspaceId: string; id: string; date: string; slot: number; mediaId: string | null; publishedAt: Date }): Promise<PublicationView>;
  markFailed(id: string, motivo: string): Promise<PublicationView>;
  latestOfDay(workspaceId: string, date: string, slot: number): Promise<PublicationView | null>;
  /** JPEG de uma publicação, para a rota pública (a empresa vem da própria linha). */
  jpegOf(id: string): Promise<Uint8Array | null>;
  /** Agendadas com a hora vencida, das mais antigas às mais novas, de todas as empresas. */
  due(now: Date, limit: number): Promise<DuePublication[]>;
  /** Em `publicando` sem mexer desde antes de `before`, de todas as empresas. */
  stuck(before: Date, limit: number): Promise<StuckPublication[]>;
  /** `agendada` volta a `aprovada`. null quando a publicação não está (mais) agendada ou é de outra empresa. */
  cancelScheduled(workspaceId: string, id: string): Promise<PublicationView | null>;
}

export interface Timing {
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  pollMs?: number;
  maxPolls?: number;
}

export interface PublishArgs extends Timing {
  repo: PublicationRepo;
  accounts: AccountRepo;
  provider: PublishingProvider;
  workspaceId: string;
  date: string;
  slot: number;
  /** O que o dono viu ao aprovar (story ou feed). Se o post do dia for do outro tipo, nada é publicado. */
  story?: boolean;
  env?: Env;
  toJpeg: (png: Uint8Array) => Promise<Uint8Array>;
}

export const KIND_CHANGED_NOTE = 'O formato do post deste dia mudou (feed ou story) depois que você o conferiu. Nada foi publicado; confira o post e aprove de novo.';

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Endereço público do app, sem a barra final. Sem ele a Meta não alcança a imagem. */
export function publicBaseUrl(env: Env = process.env): string {
  const raw = env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
  if (!raw || !/^https:\/\/[^\s/]+/.test(raw)) {
    console.error('Publicação: defina PUBLIC_BASE_URL no servidor com o endereço HTTPS que a Meta alcança e reinicie o app.');
    throw new ApiError(
      'O endereço público do painel não está configurado, então o Instagram não alcança a imagem. Avise quem cuida do sistema.',
      503
    );
  }
  return raw;
}

export const CAROUSEL_BLOCKED = 'Este post é um carrossel e o painel ainda não publica carrossel no Instagram: só a capa iria ao ar. Baixe os slides em “Pedir à equipe” (no Criar post) e publique pelo aplicativo do Instagram.';

/** Tudo que pode ser conferido do post antes de qualquer chamada à Meta ou gravação. */
function checkPost(post: DayPost | null): DayPost {
  if (!post) throw new ApiError('Este dia ainda não tem post salvo. Gere e salve o post antes de publicar.', 404);
  if (post.carousel) throw new ApiError(CAROUSEL_BLOCKED, 400);
  if (!PUBLISHABLE_FORMATS.includes(post.formatId)) throw new ApiError(UNPUBLISHABLE_FORMAT, 400);
  if (post.imageProvider === PLACEHOLDER_IMAGE_PROVIDER) {
    throw new ApiError('A imagem deste post é a foto padrão antiga, que não tem relação com o assunto. Gere o post de novo antes de publicar.', 400);
  }
  if (!isStoryFormat(post.formatId) && post.legenda.length > CAPTION_LIMIT) {
    throw new ApiError(`A legenda tem ${post.legenda.length} caracteres e o Instagram aceita até ${CAPTION_LIMIT}. Reduza a legenda.`, 400);
  }
  return post;
}

/** Conta usável para publicar; recusa conta vencida ou revogada. */
export function usableAccount(account: StoredAccount | null): StoredAccount {
  if (!account) throw new ApiError('Conecte o Instagram antes de publicar (Ajustes > Instagram).', 400);
  if (account.estado === 'vencida' || account.estado === 'revogada') {
    throw new ApiError(`A conta do Instagram está ${account.estado}. Conecte-a de novo em Ajustes > Instagram.`, 400);
  }
  return account;
}

export function blockedMessage(estado: PublicationEstado): string {
  return estado === 'agendada'
    ? 'Este post já está agendado. Cancele o agendamento antes de publicar agora ou de agendar de novo.'
    : 'Este post já foi publicado ou está sendo publicado agora.';
}

export const CONCURRENT_NOTE = 'Outro pedido de publicação do mesmo post estava em andamento. Confira o Instagram e tente de novo se for preciso.';

function reasonOf(error: unknown, step: 'preparar' | 'publicar'): string {
  if (error instanceof ApiError) {
    // Falha de rede ou resposta ilegível na hora de publicar: a Meta pode ter publicado
    return step === 'publicar' && error.status === 502 ? `${error.message}${AMBIGUOUS_NOTE}` : error.message;
  }
  return step === 'publicar' ? `Erro interno ao publicar.${AMBIGUOUS_NOTE}` : 'Erro interno ao publicar.';
}

/** Tudo que `prepare` confere antes de gravar: serve a publicar agora e a agendar. */
export interface Prepared {
  baseUrl: string;
  key: Buffer;
  account: StoredAccount;
  post: DayPost;
  token: string;
  story: boolean;
  /** A legenda que a publicação guarda: story não tem. */
  legenda: string;
}

export async function prepare(args: { repo: PublicationRepo; accounts: AccountRepo; workspaceId: string; date: string; slot: number; story?: boolean; env?: Env }): Promise<Prepared> {
  const { repo, accounts, workspaceId, date, slot, env } = args;
  const baseUrl = publicBaseUrl(env);
  const key = readEncryptionKey(env);
  const account = usableAccount(await accounts.find(workspaceId));
  const post = checkPost(await repo.postOfDay(workspaceId, date, slot));
  const story = isStoryFormat(post.formatId);
  if (args.story !== undefined && args.story !== story) throw new ApiError(KIND_CHANGED_NOTE, 409);
  const blocked = await repo.blocking(workspaceId, date, slot);
  if (blocked) throw new ApiError(blockedMessage(blocked), 409);
  return { baseUrl, key, account, post, story, legenda: story ? '' : post.legenda, token: decryptToken(account.tokenCifrado, key) };
}

export async function makeJpeg(toJpeg: PublishArgs['toJpeg'], image: Uint8Array): Promise<Uint8Array> {
  try {
    return await toJpeg(image);
  } catch {
    throw new ApiError('Não foi possível converter a imagem do post em JPEG. Gere a arte de novo.', 400);
  }
}

/** Dados de uma publicação já reservada (`publicando`) para o núcleo de publicar. */
export interface ClaimedPublication extends Timing {
  repo: PublicationRepo;
  provider: PublishingProvider;
  env?: Env;
  baseUrl: string;
  token: string;
  igUserId: string;
  id: string;
  workspaceId: string;
  date: string;
  slot: number;
  legenda: string;
  story: boolean;
}

/**
 * Do contêiner à publicação, para uma publicação já reservada. Qualquer erro deixa a publicação `falhou` com o motivo
 * (INV-4) e sobe como ApiError. Usado por "publicar agora" e pelo job de agendadas.
 */
export async function runClaimed(c: ClaimedPublication): Promise<PublicationView> {
  const now = c.now ?? (() => new Date());
  const sleep = c.sleep ?? realSleep;
  const pollMs = c.pollMs ?? POLL_INTERVAL_MS;
  const maxPolls = c.maxPolls ?? MAX_POLLS;

  let step: 'preparar' | 'publicar' = 'preparar';
  try {
    const imageUrl = `${c.baseUrl}${mediaPath(c.id, signMediaToken(c.id, now(), c.env))}`;
    const { creationId } = await c.provider.criarConteiner(c.token, c.igUserId, { imageUrl, legenda: c.legenda, story: c.story });
    await c.repo.saveCreationId(c.id, creationId);

    let ready = false;
    for (let i = 0; i < maxPolls && !ready; i++) {
      const { status, detalhe } = await c.provider.statusConteiner(c.token, creationId);
      if (status === 'FINISHED') ready = true;
      else if (status === 'ERROR' || status === 'EXPIRED') {
        throw new ApiError(`A Meta não conseguiu processar a imagem${detalhe ? ` (${detalhe})` : ''}.`, 400);
      } else if (status === 'PUBLISHED') {
        throw new ApiError('A Meta informa que este contêiner já foi publicado. Confira no Instagram.', 409);
      } else await sleep(pollMs);
    }
    if (!ready) throw new ApiError('A Meta demorou demais para processar a imagem. Tente de novo em instantes.', 504);

    step = 'publicar';
    let published: { mediaId: string | null } | null = null;
    for (let attempt = 0; !published; attempt++) {
      try {
        published = await c.provider.publicarConteiner(c.token, c.igUserId, creationId);
      } catch (error) {
        const notReady = error instanceof MetaRefusal && error.code === NOT_READY_CODE;
        if (!notReady || attempt >= NOT_READY_WAITS_MS.length) throw error;
        await sleep(NOT_READY_WAITS_MS[attempt]);
      }
    }
    const { mediaId } = published;
    return await c.repo.markPublished({ workspaceId: c.workspaceId, id: c.id, date: c.date, slot: c.slot, mediaId, publishedAt: now() });
  } catch (error) {
    const motivo = reasonOf(error, step);
    if (!(error instanceof ApiError)) console.error('Falha ao publicar no Instagram:', error instanceof Error ? error.name : 'erro desconhecido');
    try {
      await c.repo.markFailed(c.id, motivo);
    } catch {
      console.error('Não foi possível gravar a falha da publicação.');
    }
    throw new ApiError(motivo, error instanceof ApiError ? error.status : 500);
  }
}

export async function approveAndPublish(args: PublishArgs): Promise<PublicationView> {
  const { repo, accounts, workspaceId, date, slot, env, toJpeg } = args;
  const now = args.now ?? (() => new Date());

  // 1. Guardas: nada disto grava nem chama a Meta
  const { baseUrl, account, post, story, legenda, token } = await prepare({ repo, accounts, workspaceId, date, slot, story: args.story, env });
  // Daqui em diante, se a Meta recusar o token, a conta é marcada (INV-6)
  const provider = guardProvider(args.provider, { accounts, workspaceId, account });

  // 2. Cota diária da Meta
  const limit = await provider.lerLimite(token, account.igUserId);
  if (limit.usado >= limit.total) {
    throw new ApiError(
      `O limite diário de publicações da Meta foi atingido (${limit.usado} de ${limit.total} nas últimas 24 horas). Tente de novo daqui a até 24 horas.`,
      429
    );
  }

  // 3. JPEG e aprovação (INV-1: só chega aqui por uma pessoa logada, e a rota exige a sessão)
  const jpeg = await makeJpeg(toJpeg, post.image);
  const { id } = await repo.create(workspaceId, { date, slot, igUserId: account.igUserId, legenda, story, jpeg, approvedAt: now() });
  if (!(await repo.claim(id))) throw new ApiError(blockedMessage('publicando'), 409);
  // Dois cliques quase juntos passam pela primeira checagem; depois de reservar, confere de novo. Se os dois se virem,
  // os dois desistem: o lado seguro é não publicar duas vezes.
  if (await repo.blocking(workspaceId, date, slot, id)) {
    await repo.markFailed(id, CONCURRENT_NOTE);
    throw new ApiError(CONCURRENT_NOTE, 409);
  }

  // 4. Publicar
  return runClaimed({
    repo,
    provider,
    env,
    baseUrl,
    token,
    igUserId: account.igUserId,
    id,
    workspaceId,
    date,
    slot,
    legenda,
    story,
    now: args.now,
    sleep: args.sleep,
    pollMs: args.pollMs,
    maxPolls: args.maxPolls
  });
}
