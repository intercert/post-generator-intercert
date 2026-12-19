// O que o cartão de uma peça do funil precisa saber do pedido que ela virou: o texto do Redator, o parecer do Revisor e o
// id da tarefa (para aprovar e gerar a arte pelos fluxos que já existem). Só LÊ (AD-8): nada aqui escreve, aprova nem gera.
// Puro (o navegador também usa): sem Prisma, Next nem rede. O repositório entra por parâmetro e tudo é por empresa (INV-3).
import { ApiError } from '@/lib/api-error';
import type { BrandReview } from '@/lib/agents/brand-review-types';
import type { InstagramPieceKind } from '@/lib/agents/funnel-types';
import { asRecord, asText, readReviewOutput } from '@/lib/agents/order-output';
import type { TaskView } from '@/lib/agents/task-types';

/** Peças por consulta: um funil tem no máximo 24; a folga cobre dois funis na tela. */
export const MAX_WORK_PIECES = 48;

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Lê o `?ids=a,b,c` da rota. */
export function parsePieceIds(raw: string | null): string[] {
  const ids = [...new Set((raw ?? '').split(',').filter(Boolean))];
  if (ids.length === 0 || ids.some((id) => !SAFE_ID.test(id))) throw new ApiError('Informe as peças (ids).', 400);
  if (ids.length > MAX_WORK_PIECES) throw new ApiError(`Consulte no máximo ${MAX_WORK_PIECES} peças por vez.`, 400);
  return ids;
}

/** A peça como o banco a guarda, no que interessa para achar o post dela. */
export interface PieceRef {
  id: string;
  funilId: string;
  tipo: string;
  ordem: number;
  titulo: string;
  tema: string;
  dia: number;
  requestId: string | null;
}

export interface PieceWork {
  pecaId: string;
  funilId: string;
  requestId: string | null;
  /** A tarefa `post` do Redator; nula se a peça não foi enviada ou o pedido sumiu. */
  post: TaskView | null;
  /** O parecer do Revisor de marca sobre o post, quando já saiu. */
  revisao: Pick<BrandReview, 'veredito' | 'parecer'> | null;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export interface PostCandidate {
  id: string;
  input: unknown;
}

/**
 * Liga cada peça de UM pedido à sua tarefa `post`. O envio cria um post por peça, na ordem do funil, com o formato igual ao
 * tipo da peça, o prazo "dia N do funil" e o tema dela; a peça enviada não se edita mais. Casa por esses dados (o tema
 * desempata peças do mesmo dia e tipo) e, se não der, pela posição, quando há tantos posts quanto peças.
 */
export function matchPosts<T extends PostCandidate>(pieces: readonly PieceRef[], posts: readonly T[]): Map<string, T> {
  const ordered = [...pieces].sort((a, b) => a.ordem - b.ordem);
  const sorted = [...posts].sort((a, b) => Number(asRecord(a.input).ordem ?? 0) - Number(asRecord(b.input).ordem ?? 0));
  const used = new Set<string>();
  const found = new Map<string, T>();

  const sameSlot = (piece: PieceRef, post: T) => {
    const input = asRecord(post.input);
    return input.formato === (piece.tipo as InstagramPieceKind) && input.prazo === `dia ${piece.dia} do funil`;
  };
  const sameTheme = (piece: PieceRef, post: T) => {
    const theme = oneLine(piece.tema) || oneLine(piece.titulo);
    const saved = asText(asRecord(post.input).tema).replace(/…$/, '');
    return saved !== '' && theme.startsWith(saved);
  };

  for (const exact of [true, false]) {
    for (const piece of ordered) {
      if (found.has(piece.id)) continue;
      const post = sorted.find((p) => !used.has(p.id) && sameSlot(piece, p) && (!exact || sameTheme(piece, p)));
      if (!post) continue;
      found.set(piece.id, post);
      used.add(post.id);
    }
  }
  if (sorted.length === ordered.length) {
    ordered.forEach((piece, i) => {
      if (!found.has(piece.id) && !used.has(sorted[i].id)) {
        found.set(piece.id, sorted[i]);
        used.add(sorted[i].id);
      }
    });
  }
  return found;
}

export interface FunnelArtRepo {
  /** As peças pedidas que são desta empresa. */
  findPieces(workspaceId: string, ids: readonly string[]): Promise<PieceRef[]>;
  /** Todas as peças desta empresa que foram nestes pedidos. */
  piecesOfRequests(workspaceId: string, requestIds: readonly string[]): Promise<PieceRef[]>;
  /** As tarefas `post` e `revisao` destes pedidos, desta empresa. */
  tasksOfRequests(workspaceId: string, requestIds: readonly string[]): Promise<Array<{ view: TaskView; input: unknown }>>;
}

/** A situação de cada peça pedida. Peça de outra empresa (ou que não existe) simplesmente não vem. */
export async function getPieceWork(repo: FunnelArtRepo, workspaceId: string, ids: readonly string[]): Promise<PieceWork[]> {
  const pieces = await repo.findPieces(workspaceId, ids);
  const requestIds = [...new Set(pieces.flatMap((p) => (p.requestId ? [p.requestId] : [])))];
  const [siblings, tasks] = requestIds.length ? await Promise.all([repo.piecesOfRequests(workspaceId, requestIds), repo.tasksOfRequests(workspaceId, requestIds)]) : [[], []];

  const posts = new Map<string, { id: string; input: unknown; view: TaskView }>();
  for (const requestId of requestIds) {
    const matched = matchPosts(
      siblings.filter((p) => p.requestId === requestId),
      tasks.filter((t) => t.view.requestId === requestId && t.view.kind === 'post').map((t) => ({ id: t.view.id, input: t.input, view: t.view }))
    );
    for (const [pieceId, post] of matched) posts.set(pieceId, post);
  }

  return pieces.map((piece) => {
    const post = posts.get(piece.id)?.view ?? null;
    const review = post ? tasks.find((t) => t.view.kind === 'revisao' && asRecord(t.input).postTaskId === post.id) : undefined;
    const read = review ? readReviewOutput(review.view.output) : null;
    return { pecaId: piece.id, funilId: piece.funilId, requestId: piece.requestId, post, revisao: read ? { veredito: read.review.veredito, parecer: read.review.parecer } : null };
  });
}

export interface PieceSituation {
  tone: 'ok' | 'neutro' | 'espera';
  text: string;
}

/** A pílula de uma peça do Instagram. `work` nulo é "ainda lendo" ou não deu para ler. */
export function pieceSituation(sent: boolean, work: PieceWork | null): PieceSituation {
  if (!sent) return { tone: 'neutro', text: 'Ainda não enviada' };
  switch (work?.post?.estado) {
    case 'pendente':
      return { tone: 'neutro', text: 'Texto na fila' };
    case 'em_andamento':
      return { tone: 'neutro', text: 'Escrevendo o texto' };
    case 'aguardando_aprovacao':
      return { tone: 'espera', text: 'Texto aguardando você' };
    case 'aprovada':
      return { tone: 'ok', text: 'Texto aprovado' };
    case 'falhou':
      return { tone: 'espera', text: 'Texto falhou' };
    case 'recusada':
      return { tone: 'neutro', text: 'Texto recusado' };
    default:
      return { tone: 'ok', text: 'Enviada à agência' };
  }
}
