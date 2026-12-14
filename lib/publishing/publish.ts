// Aprovar e publicar um post agora no Instagram. Sem Next e sem Prisma: repositórios, provedor, conversão de imagem e
// espera entram por parâmetro, então os testes rodam sem banco, sem rede e sem publicar nada de verdade.
import { ApiError } from '@/lib/api-error';
import { CAPTION_LIMIT, PUBLISHABLE_FORMATS } from '@/lib/publishing/constants';
import { mediaPath, signMediaToken } from '@/lib/publishing/media-token';
import type { AccountRepo } from '@/lib/publishing/instagram-account';
import { decryptToken, readEncryptionKey, type Env } from '@/lib/publishing/token-vault';
import type { PublicationView, PublishingProvider } from '@/lib/publishing/types';

const POLL_INTERVAL_MS = 2000;
const MAX_POLLS = 30;
const AMBIGUOUS_NOTE = ' Confira no Instagram se o post foi publicado antes de tentar de novo.';

export interface DayPost {
  formatId: string;
  legenda: string;
  image: Uint8Array;
}

export interface PublicationRepo {
  postOfDay(workspaceId: string, date: string, slot: number): Promise<DayPost | null>;
  /** Há uma publicação `publicando` ou `publicada` para este post (fora a de `exceptId`, se vier)? */
  blocking(workspaceId: string, date: string, slot: number, exceptId?: string): Promise<boolean>;
  create(
    workspaceId: string,
    data: { date: string; slot: number; igUserId: string; legenda: string; jpeg: Uint8Array; approvedAt: Date }
  ): Promise<{ id: string }>;
  /** Passa `aprovada` para `publicando` de forma atômica. false quando outro pedido já a pegou. */
  claim(id: string): Promise<boolean>;
  saveCreationId(id: string, creationId: string): Promise<void>;
  /** Marca `publicada` e o item do calendário como `postado`, na mesma transação. */
  markPublished(args: { workspaceId: string; id: string; date: string; slot: number; mediaId: string; publishedAt: Date }): Promise<PublicationView>;
  markFailed(id: string, motivo: string): Promise<PublicationView>;
  latestOfDay(workspaceId: string, date: string, slot: number): Promise<PublicationView | null>;
  /** JPEG de uma publicação, para a rota pública (a empresa vem da própria linha). */
  jpegOf(id: string): Promise<Uint8Array | null>;
}

export interface PublishArgs {
  repo: PublicationRepo;
  accounts: AccountRepo;
  provider: PublishingProvider;
  workspaceId: string;
  date: string;
  slot: number;
  env?: Env;
  now?: () => Date;
  toJpeg: (png: Uint8Array) => Promise<Uint8Array>;
  sleep?: (ms: number) => Promise<void>;
  pollMs?: number;
  maxPolls?: number;
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Endereço público do app, sem a barra final. Sem ele a Meta não alcança a imagem. */
export function publicBaseUrl(env: Env = process.env): string {
  const raw = env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
  if (!raw || !/^https:\/\/[^\s/]+/.test(raw)) {
    throw new ApiError(
      'O endereço público do painel não está configurado. Defina PUBLIC_BASE_URL no servidor com o endereço HTTPS que a Meta alcança (por exemplo https://painel.suaempresa.com.br) e reinicie o app.',
      503
    );
  }
  return raw;
}

/** Tudo que pode ser conferido antes de qualquer chamada à Meta ou gravação. */
function checkPost(post: DayPost | null): DayPost {
  if (!post) throw new ApiError('Este dia ainda não tem post salvo. Gere e salve o post antes de publicar.', 404);
  if (!PUBLISHABLE_FORMATS.includes(post.formatId)) {
    throw new ApiError('Por enquanto o painel só publica posts de feed (quadrado ou retrato). Stories ainda não.', 400);
  }
  if (post.legenda.length > CAPTION_LIMIT) {
    throw new ApiError(`A legenda tem ${post.legenda.length} caracteres e o Instagram aceita até ${CAPTION_LIMIT}. Reduza a legenda.`, 400);
  }
  return post;
}

function reasonOf(error: unknown, step: 'preparar' | 'publicar'): string {
  if (error instanceof ApiError) {
    // Falha de rede ou resposta ilegível na hora de publicar: a Meta pode ter publicado
    return step === 'publicar' && error.status === 502 ? `${error.message}${AMBIGUOUS_NOTE}` : error.message;
  }
  return step === 'publicar' ? `Erro interno ao publicar.${AMBIGUOUS_NOTE}` : 'Erro interno ao publicar.';
}

export async function approveAndPublish(args: PublishArgs): Promise<PublicationView> {
  const { repo, accounts, provider, workspaceId, date, slot, env, toJpeg } = args;
  const now = args.now ?? (() => new Date());
  const sleep = args.sleep ?? realSleep;
  const pollMs = args.pollMs ?? POLL_INTERVAL_MS;
  const maxPolls = args.maxPolls ?? MAX_POLLS;

  // 1. Guardas: nada disto grava nem chama a Meta
  const baseUrl = publicBaseUrl(env);
  const key = readEncryptionKey(env);
  const account = await accounts.find(workspaceId);
  if (!account) throw new ApiError('Conecte o Instagram antes de publicar (menu Instagram).', 400);
  if (account.estado === 'vencida' || account.estado === 'revogada') {
    throw new ApiError(`A conta do Instagram está ${account.estado}. Conecte-a de novo no menu Instagram.`, 400);
  }
  const post = checkPost(await repo.postOfDay(workspaceId, date, slot));
  if (await repo.blocking(workspaceId, date, slot)) {
    throw new ApiError('Este post já foi publicado ou está sendo publicado agora.', 409);
  }
  const token = decryptToken(account.tokenCifrado, key);

  // 2. Cota diária da Meta
  const limit = await provider.lerLimite(token, account.igUserId);
  if (limit.usado >= limit.total) {
    throw new ApiError(
      `O limite diário de publicações da Meta foi atingido (${limit.usado} de ${limit.total} nas últimas 24 horas). Tente de novo daqui a até 24 horas.`,
      429
    );
  }

  // 3. JPEG e aprovação (INV-1: só chega aqui por uma pessoa logada, e a rota exige a sessão)
  let jpeg: Uint8Array;
  try {
    jpeg = await toJpeg(post.image);
  } catch {
    throw new ApiError('Não foi possível converter a imagem do post em JPEG. Gere a arte de novo.', 400);
  }
  const { id } = await repo.create(workspaceId, { date, slot, igUserId: account.igUserId, legenda: post.legenda, jpeg, approvedAt: now() });
  if (!(await repo.claim(id))) throw new ApiError('Este post já foi publicado ou está sendo publicado agora.', 409);
  // Dois cliques quase juntos passam pela primeira checagem; depois de reservar, confere de novo. Se os dois se virem,
  // os dois desistem: o lado seguro é não publicar duas vezes.
  if (await repo.blocking(workspaceId, date, slot, id)) {
    const motivo = 'Outro pedido de publicação do mesmo post estava em andamento. Confira o Instagram e tente de novo se for preciso.';
    await repo.markFailed(id, motivo);
    throw new ApiError(motivo, 409);
  }

  // 4. Publicar. Daqui em diante qualquer erro deixa a publicação `falhou` com o motivo (INV-4)
  let step: 'preparar' | 'publicar' = 'preparar';
  try {
    const imageUrl = `${baseUrl}${mediaPath(id, signMediaToken(id, now(), env))}`;
    const { creationId } = await provider.criarConteiner(token, account.igUserId, { imageUrl, legenda: post.legenda });
    await repo.saveCreationId(id, creationId);

    let ready = false;
    for (let i = 0; i < maxPolls && !ready; i++) {
      const { status, detalhe } = await provider.statusConteiner(token, creationId);
      if (status === 'FINISHED') ready = true;
      else if (status === 'ERROR' || status === 'EXPIRED') {
        throw new ApiError(`A Meta não conseguiu processar a imagem${detalhe ? ` (${detalhe})` : ''}.`, 400);
      } else if (status === 'PUBLISHED') {
        throw new ApiError('A Meta informa que este contêiner já foi publicado. Confira no Instagram.', 409);
      } else await sleep(pollMs);
    }
    if (!ready) throw new ApiError('A Meta demorou demais para processar a imagem. Tente de novo em instantes.', 504);

    step = 'publicar';
    const { mediaId } = await provider.publicarConteiner(token, account.igUserId, creationId);
    return await repo.markPublished({ workspaceId, id, date, slot, mediaId, publishedAt: now() });
  } catch (error) {
    const motivo = reasonOf(error, step);
    if (!(error instanceof ApiError)) console.error('Falha ao publicar no Instagram:', error instanceof Error ? error.name : 'erro desconhecido');
    try {
      await repo.markFailed(id, motivo);
    } catch {
      console.error('Não foi possível gravar a falha da publicação.');
    }
    throw new ApiError(motivo, error instanceof ApiError ? error.status : 500);
  }
}
