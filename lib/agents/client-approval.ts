// Aprovação do CLIENTE por link, sem login (a primeira parte pública do app). Puro: o repositório, a fonte do conteúdo e o
// relógio entram por parâmetro; os testes usam os de memória (`client-approval-memory.ts`).
//
// Regras de segurança, nesta ordem de importância:
//  1. O código do link tem 32 bytes aleatórios (256 bits, base64url). O banco guarda SÓ o SHA-256 dele em hexadecimal: o
//     código sai uma vez na resposta ao dono e nunca mais, nem em log nem em listagem.
//  2. Link inexistente, cancelado, vencido ou de código mal formado respondem IGUAL (404, mesma mensagem): quem não tem o
//     código não descobre o que existe.
//  3. O que o cliente vê é uma lista FECHADA de campos (`ClientView`): título, legenda, hashtags, se há imagem e o nome da
//     empresa. Nada de id de banco, custo, provedor, tarefa, nota, ficha, parecer do Revisor nem token do Instagram.
//  4. A resposta do cliente é só informação (AD-8): nada aqui aprova, recusa, agenda ou publica. O dono decide como sempre.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { ApiError } from '@/lib/api-error';
import { createRateLimiter, type RateLimiter } from '@/lib/rate-limit';

export const DEFAULT_VALIDITY_DAYS = 7;
export const MAX_VALIDITY_DAYS = 30;
export const COMMENT_MAX = 1000;
export const NAME_MAX = 120;
/** Para "Pedir ajustes" o comentário é obrigatório: sem dizer o que mudar, o dono não tem o que fazer. */
export const ADJUST_COMMENT_MIN = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ApprovalState = 'aguardando' | 'aprovado' | 'ajustes' | 'expirado' | 'cancelado';
export type ClientDecision = 'aprovado' | 'ajustes';
export const CLIENT_DECISIONS: readonly ClientDecision[] = ['aprovado', 'ajustes'];

/** Uma linha de `ClientApproval` como o núcleo a lê. */
export interface ApprovalRow {
  id: string;
  workspaceId: string;
  taskId: string | null;
  date: string | null;
  slot: number | null;
  tokenHash: string;
  estado: ApprovalState;
  nomeCliente: string | null;
  comentario: string | null;
  expiraEm: Date;
  respondidoEm: Date | null;
  createdAt: Date;
}

/** O item que o link mostra: uma tarefa `arte`/`post` OU um post do calendário (dia e posição). Um dos dois, nunca ambos. */
export type ApprovalTarget = { taskId: string; date?: undefined; slot?: undefined } | { taskId?: undefined; date: string; slot: number };

export interface ApprovalRepo {
  /** Cancela os links ainda `aguardando` do mesmo item e cria o novo, na mesma transação. */
  create(input: { workspaceId: string; target: ApprovalTarget; tokenHash: string; expiraEm: Date; now: Date }): Promise<ApprovalRow>;
  findByHash(tokenHash: string): Promise<ApprovalRow | null>;
  /** Grava a resposta só se o link ainda está `aguardando` e não venceu (atômico). false se não gravou. */
  respond(input: { id: string; estado: ClientDecision; nomeCliente: string | null; comentario: string | null; now: Date }): Promise<boolean>;
  /** Cancela os links `aguardando` do item. Devolve quantos foram cancelados. */
  cancel(input: { workspaceId: string; target: ApprovalTarget }): Promise<number>;
  /** Os links do item, do mais novo para o mais antigo. */
  listFor(workspaceId: string, target: ApprovalTarget): Promise<ApprovalRow[]>;
  /** Os links das tarefas, do mais novo para o mais antigo (a caixa de Aprovações). */
  listForTasks(workspaceId: string, taskIds: readonly string[]): Promise<ApprovalRow[]>;
}

/** O que o cliente vê: lista fechada. NÃO acrescente campo aqui sem pensar no que ele revela. */
export interface ClientView {
  /** Nome da empresa do cliente (o nome da empresa na agência). */
  cliente: string;
  titulo: string;
  legenda: string;
  hashtags: string[];
  /** A arte vem por `/api/public/aprovacao/<código>/imagem`; aqui só se diz se existe. */
  temImagem: boolean;
}

export interface ContentSource {
  /** O conteúdo do item, ou null se o item não existe nesta empresa ou não é de um tipo que se mostre ao cliente. */
  describe(workspaceId: string, target: ApprovalTarget): Promise<ClientView | null>;
  /** A imagem do item (PNG, JPEG ou WebP), ou null. */
  image(workspaceId: string, target: ApprovalTarget): Promise<{ bytes: Uint8Array; type: string } | null>;
}

export interface ApprovalDeps {
  repo: ApprovalRepo;
  source: ContentSource;
  now?: () => Date;
  /** Para os testes: gera os bytes do código. */
  randomBytes?: (size: number) => Buffer;
}

const clock = (deps: ApprovalDeps) => (deps.now ?? (() => new Date()))();

// ---------------------------------------------------------------------------------------------------------------------
// Código e hash
// ---------------------------------------------------------------------------------------------------------------------

/** 32 bytes em base64url dão 43 caracteres. */
const CODE_FORMAT = /^[A-Za-z0-9_-]{43}$/;

export const isCodeFormat = (value: unknown): value is string => typeof value === 'string' && CODE_FORMAT.test(value);

export const hashCode = (codigo: string): string => createHash('sha256').update(codigo).digest('hex');

function newCode(deps: ApprovalDeps): string {
  return (deps.randomBytes ?? randomBytes)(32).toString('base64url');
}

/** Compara dois hashes em hexadecimal em tempo constante. */
function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'utf8');
  const y = Buffer.from(b, 'utf8');
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---------------------------------------------------------------------------------------------------------------------
// Erros
// ---------------------------------------------------------------------------------------------------------------------

/** A MESMA resposta para link inexistente, cancelado, vencido ou código mal formado. Uma função, para nunca divergir. */
export const unavailable = (): ApiError => new ApiError('Este link não está disponível. Ele pode ter vencido ou ter sido cancelado. Peça um novo link a quem enviou.', 404);

/** O link já recebeu a resposta do cliente (410). Leva a decisão, que só quem tem o código vê. */
export class LinkAnsweredError extends ApiError {
  constructor(public decisao: ClientDecision) {
    super('Este link já foi respondido. Obrigado! A sua resposta já chegou a quem enviou.', 410);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Texto puro
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Texto puro: sem etiquetas HTML, sem `<` nem `>`, sem caracteres de controle (mantém quebra de linha e tabulação como
 * espaço), com espaços repetidos recolhidos. A tela escapa tudo de qualquer jeito; isto evita guardar lixo.
 */
export function plainText(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
    .replace(/<\/?[A-Za-z!][^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function readText(value: unknown, max: number, label: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new ApiError(`${label} inválido.`, 400);
  if (value.trim().length > max) throw new ApiError(`${label} passou de ${max} caracteres. Encurte um pouco.`, 400);
  return plainText(value) || null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Alvo
// ---------------------------------------------------------------------------------------------------------------------

const TASK_ID = /^[A-Za-z0-9_-]{1,60}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Lê `{ taskId }` ou `{ date, slot }` do pedido do dono; ApiError 400 se não for exatamente um dos dois. */
export function parseTarget(input: { taskId?: unknown; date?: unknown; slot?: unknown }): ApprovalTarget {
  const hasTask = input.taskId !== undefined && input.taskId !== null && input.taskId !== '';
  const hasDay = (input.date !== undefined && input.date !== null && input.date !== '') || (input.slot !== undefined && input.slot !== null && input.slot !== '');
  if (hasTask === hasDay) throw new ApiError('Diga o item: uma tarefa (taskId) ou um post do calendário (date e slot).', 400);
  if (hasTask) {
    if (typeof input.taskId !== 'string' || !TASK_ID.test(input.taskId)) throw new ApiError('Identificador da tarefa inválido.', 400);
    return { taskId: input.taskId };
  }
  const slot = typeof input.slot === 'string' && /^\d+$/.test(input.slot) ? Number(input.slot) : input.slot;
  if (typeof input.date !== 'string' || !DATE.test(input.date) || (slot !== 1 && slot !== 2)) {
    throw new ApiError('Dia ou posição do post inválidos. Use a data AAAA-MM-DD e a posição 1 ou 2.', 400);
  }
  return { date: input.date, slot };
}

// ---------------------------------------------------------------------------------------------------------------------
// Estado
// ---------------------------------------------------------------------------------------------------------------------

/** O estado de verdade: um `aguardando` cuja validade passou conta como `expirado`. */
export function effectiveState(row: Pick<ApprovalRow, 'estado' | 'expiraEm'>, now: Date): ApprovalState {
  return row.estado === 'aguardando' && row.expiraEm.getTime() <= now.getTime() ? 'expirado' : row.estado;
}

/** O que o dono vê de um link: estado e resposta. NUNCA o código nem o hash. */
export interface ClientLinkStatus {
  estado: ApprovalState;
  criadoEm: string;
  expiraEm: string;
  respondidoEm: string | null;
  nomeCliente: string | null;
  comentario: string | null;
}

export function toStatus(row: ApprovalRow, now: Date): ClientLinkStatus {
  return {
    estado: effectiveState(row, now),
    criadoEm: row.createdAt.toISOString(),
    expiraEm: row.expiraEm.toISOString(),
    respondidoEm: row.respondidoEm ? row.respondidoEm.toISOString() : null,
    nomeCliente: row.nomeCliente,
    comentario: row.comentario
  };
}

/** O link mais relevante do item: o ativo, se houver; senão o mais novo (a resposta que já chegou, o vencido...). */
function pickCurrent(rows: readonly ApprovalRow[], now: Date): ApprovalRow | null {
  return rows.find((r) => effectiveState(r, now) === 'aguardando') ?? rows[0] ?? null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Do dono: criar, cancelar, consultar
// ---------------------------------------------------------------------------------------------------------------------

export function parseValidityDays(value: unknown): number {
  if (value === undefined || value === null) return DEFAULT_VALIDITY_DAYS;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_VALIDITY_DAYS) {
    throw new ApiError(`A validade do link vai de 1 a ${MAX_VALIDITY_DAYS} dias.`, 400);
  }
  return value;
}

export interface CreatedLink {
  /** O código em claro: sai AQUI, uma vez, e não é guardado em lugar nenhum. */
  codigo: string;
  expiraEm: Date;
}

/** Cria o link do item e cancela o anterior. O item precisa existir na empresa e ter o que mostrar ao cliente. */
export async function createLink(deps: ApprovalDeps, workspaceId: string, input: { taskId?: unknown; date?: unknown; slot?: unknown; dias?: unknown }): Promise<CreatedLink> {
  const target = parseTarget(input);
  const dias = parseValidityDays(input.dias);
  const view = await deps.source.describe(workspaceId, target);
  if (!view) throw new ApiError('Este item não existe ou não tem um post com texto para mostrar ao cliente. Só vale arte ou post.', 404);

  const now = clock(deps);
  const codigo = newCode(deps);
  const expiraEm = new Date(now.getTime() + dias * DAY_MS);
  await deps.repo.create({ workspaceId, target, tokenHash: hashCode(codigo), expiraEm, now });
  return { codigo, expiraEm };
}

/** Cancela o link ativo do item. Devolve quantos foram cancelados (0 se não havia). */
export async function cancelLink(deps: ApprovalDeps, workspaceId: string, input: { taskId?: unknown; date?: unknown; slot?: unknown }): Promise<number> {
  return deps.repo.cancel({ workspaceId, target: parseTarget(input) });
}

/** O estado do link do item, ou null se nunca houve. */
export async function linkStatus(deps: ApprovalDeps, workspaceId: string, input: { taskId?: unknown; date?: unknown; slot?: unknown }): Promise<ClientLinkStatus | null> {
  const now = clock(deps);
  const row = pickCurrent(await deps.repo.listFor(workspaceId, parseTarget(input)), now);
  return row ? toStatus(row, now) : null;
}

/** O estado do link de cada tarefa (só as que já tiveram um). Para a caixa de Aprovações mostrar o selo. */
export async function statusByTask(deps: ApprovalDeps, workspaceId: string, taskIds: readonly string[]): Promise<Record<string, ClientLinkStatus>> {
  const ids = [...new Set(taskIds.filter((id) => TASK_ID.test(id)))];
  if (ids.length === 0) return {};
  const now = clock(deps);
  const rows = await deps.repo.listForTasks(workspaceId, ids);
  const out: Record<string, ClientLinkStatus> = {};
  for (const id of ids) {
    const row = pickCurrent(
      rows.filter((r) => r.taskId === id),
      now
    );
    if (row) out[id] = toStatus(row, now);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// Do cliente: abrir, ver, responder
// ---------------------------------------------------------------------------------------------------------------------

/**
 * Acha o link pelo código e confere que vale. Mesmo erro (404) para código mal formado, inexistente, cancelado e vencido;
 * 410 só quando já foi respondido. O hash é comparado em tempo constante depois da busca.
 */
export async function openLink(deps: ApprovalDeps, codigo: unknown): Promise<ApprovalRow> {
  if (!isCodeFormat(codigo)) throw unavailable();
  const hash = hashCode(codigo);
  const row = await deps.repo.findByHash(hash);
  if (!row || !sameHash(row.tokenHash, hash)) throw unavailable();
  const state = effectiveState(row, clock(deps));
  if (state === 'aprovado' || state === 'ajustes') throw new LinkAnsweredError(state);
  if (state !== 'aguardando') throw unavailable();
  return row;
}

function targetOf(row: ApprovalRow): ApprovalTarget {
  if (row.taskId) return { taskId: row.taskId };
  if (row.date && (row.slot === 1 || row.slot === 2)) return { date: row.date, slot: row.slot };
  throw unavailable();
}

/** O que o cliente vê. Mesmo que o item sumisse (apagado), responde o 404 genérico. */
export async function lookup(deps: ApprovalDeps, codigo: unknown): Promise<ClientView> {
  const row = await openLink(deps, codigo);
  const view = await deps.source.describe(row.workspaceId, targetOf(row));
  if (!view) throw unavailable();
  // Lista fechada: copia campo a campo, para um campo a mais da fonte nunca vazar
  return { cliente: view.cliente, titulo: view.titulo, legenda: view.legenda, hashtags: [...view.hashtags], temImagem: view.temImagem };
}

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** A imagem do post, só se o link vale. Tipo fora de PNG, JPEG e WebP não é servido (nada de SVG). */
export async function linkImage(deps: ApprovalDeps, codigo: unknown): Promise<{ bytes: Uint8Array; type: string }> {
  const row = await openLink(deps, codigo);
  const image = await deps.source.image(row.workspaceId, targetOf(row));
  if (!image || !IMAGE_TYPES.includes(image.type)) throw unavailable();
  return image;
}

export interface ClientAnswer {
  codigo: unknown;
  decisao: unknown;
  nome?: unknown;
  comentario?: unknown;
}

/** Registra a resposta do cliente. Uma só por link. Não decide nada pelo dono (AD-8). */
export async function respond(deps: ApprovalDeps, input: ClientAnswer): Promise<{ decisao: ClientDecision }> {
  const row = await openLink(deps, input.codigo);
  const decisao = CLIENT_DECISIONS.find((d) => d === input.decisao);
  if (!decisao) throw new ApiError('Escolha “Aprovar” ou “Pedir ajustes”.', 400);
  const nomeCliente = readText(input.nome, NAME_MAX, 'Nome');
  const comentario = readText(input.comentario, COMMENT_MAX, 'Comentário');
  if (decisao === 'ajustes' && (comentario?.length ?? 0) < ADJUST_COMMENT_MIN) {
    throw new ApiError('Conte o que precisa mudar, para quem cuida do post conseguir ajustar.', 400);
  }

  const saved = await deps.repo.respond({ id: row.id, estado: decisao, nomeCliente, comentario, now: clock(deps) });
  if (!saved) {
    // Perdeu a corrida (respondido ao mesmo tempo) ou o link acabou de vencer: a resposta certa vem do estado atual
    await openLink(deps, input.codigo);
    throw unavailable();
  }
  return { decisao };
}

// ---------------------------------------------------------------------------------------------------------------------
// Limite de tentativas (em memória)
// ---------------------------------------------------------------------------------------------------------------------

const TEN_MINUTES = 10 * 60 * 1000;
export const RETRY_AFTER_SECONDS = 600;

export interface ApprovalGuard {
  /** Conta o pedido; lança 429 se o IP ou o código passaram do limite. `kind` 'resposta' tem limite menor por código. */
  check(ip: string, codigo: string, kind: 'ver' | 'resposta'): void;
  /** Conta uma falha (link que não valeu) do IP. Muitas falhas seguidas bloqueiam o IP por um tempo. */
  failed(ip: string): void;
}

export const tooMany = (): ApiError => new ApiError('Muitas tentativas. Espere alguns minutos e tente de novo.', 429);

/**
 * Limites por IP e por código. Em memória: com várias instâncias do app cada uma conta o que viu (veja `rate-limit.ts`).
 * O IP vem do cabeçalho do proxy reverso; atrás de um proxy que não o sobrescreve ele pode ser forjado, e então só o limite
 * por código segura. Os números são folgados para uma pessoa abrindo o link no celular e baixos para quem tenta adivinhar.
 */
export function createApprovalGuard(now: () => number = Date.now): ApprovalGuard {
  const ipAll: RateLimiter = createRateLimiter({ windowMs: TEN_MINUTES, max: 120, now });
  const ipFail: RateLimiter = createRateLimiter({ windowMs: TEN_MINUTES, max: 15, now });
  const codeAll: RateLimiter = createRateLimiter({ windowMs: TEN_MINUTES, max: 60, now });
  const codeAnswers: RateLimiter = createRateLimiter({ windowMs: TEN_MINUTES, max: 8, now });
  return {
    check(ip, codigo, kind) {
      // A chave do código é um hash curto: o código em claro nunca fica guardado na memória do limitador
      const key = hashCode(codigo).slice(0, 24);
      const okIp = ipAll.hit(ip);
      const okFail = ipFail.count(ip) < 15;
      const okCode = codeAll.hit(key);
      const okAnswer = kind === 'resposta' ? codeAnswers.hit(key) : true;
      if (!okIp || !okFail || !okCode || !okAnswer) throw tooMany();
    },
    failed(ip) {
      ipFail.hit(ip);
    }
  };
}

/** O IP do pedido pelos cabeçalhos do proxy reverso; 'desconhecido' se não houver (todos caem no mesmo balde). */
export function clientIp(headers: Pick<Headers, 'get'>): string {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const real = headers.get('x-real-ip')?.trim();
  const ip = forwarded || real || 'desconhecido';
  return ip.slice(0, 64);
}
