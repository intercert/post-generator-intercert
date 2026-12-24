// Ligar (ou desligar) uma peça do Instagram ao post do calendário que nasceu dela. É o que permite medir o funil: a peça
// aponta para o post (dia e posição) e a medição acha a publicação e os números dele. Só grava o vínculo: nada publica,
// agenda nem escreve (AD-8). Por empresa (INV-3): o funil, a peça e o post são sempre lidos com `workspaceId`.
// Puro: os repositórios entram por parâmetro, então os testes não usam banco, rede nem chave de API.
import { ApiError } from '@/lib/api-error';
import { parseFunnelId, parsePieceId } from '@/lib/agents/funnel-send';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import type { LinkRequest } from '@/lib/agents/funnel-results-types';
import { isInstagramPiece, type FunnelPieceView } from '@/lib/agents/funnel-types';
import { isValidDate, parseSlot } from '@/lib/calendar';

/** A peça a que um post já está ligado (de qualquer funil da empresa). */
export interface LinkedPiece {
  funnelId: string;
  pieceId: string;
  pieceTitulo: string;
  funnelTitulo: string;
}

/** O que o vínculo precisa saber dos posts, sempre dentro de uma empresa. */
export interface PostLinks {
  /** O post (dia e posição) existe nesta empresa? */
  exists(workspaceId: string, date: string, slot: number): Promise<boolean>;
  /** A peça a que o post já está ligado, ou nulo. */
  linkedTo(workspaceId: string, date: string, slot: number): Promise<LinkedPiece | null>;
}

export interface LinkDeps {
  funnels: Pick<FunnelRepo, 'find' | 'linkPost'>;
  posts: PostLinks;
}

/** O corpo de `POST …/vinculo`: `{ pecaId, date, slot }` para ligar ou `{ pecaId, desligar: true }`. Erro: ApiError 400 em português. */
export function parseLinkBody(body: Record<string, unknown>): LinkRequest {
  const pecaId = parsePieceId(body.pecaId);
  const hasPost = body.date !== undefined || body.slot !== undefined;
  if (body.desligar === true) {
    if (hasPost) throw new ApiError('Envie o post para ligar OU desligar: true, não os dois.', 400);
    return { pecaId, post: null };
  }
  if (!isValidDate(body.date)) throw new ApiError('Escolha o dia do post (AAAA-MM-DD).', 400);
  const slot = parseSlot(body.slot);
  if (slot === null) throw new ApiError('A posição do post no dia é 1 ou 2.', 400);
  return { pecaId, post: { date: body.date, slot } };
}

/**
 * Liga a peça ao post (ou desliga). Funil ou peça de outra empresa (ou que não existe): 404. Peça de apoio: 400 (só o
 * Instagram tem post). Post que não existe na empresa: 404. Post já ligado a OUTRA peça: 409 (um post só serve a uma peça).
 * Funil arquivado fica só para consulta: 409.
 */
export async function linkPiece(deps: LinkDeps, workspaceId: string, funnelId: string, body: Record<string, unknown>): Promise<FunnelPieceView> {
  const id = parseFunnelId(funnelId);
  const request = parseLinkBody(body);
  const funnel = await deps.funnels.find(workspaceId, id);
  if (!funnel) throw new ApiError('Funil não encontrado.', 404);
  const piece = funnel.pecas.find((p) => p.id === request.pecaId);
  if (!piece) throw new ApiError('Peça não encontrada neste funil.', 404);
  if (funnel.estado === 'arquivado') throw new ApiError('Este funil está arquivado e fica só para consulta. Os vínculos não mudam mais.', 409);

  if (request.post) {
    if (!isInstagramPiece(piece.tipo)) throw new ApiError('Só as peças do Instagram se ligam a um post. As peças de apoio não têm post.', 400);
    const { date, slot } = request.post;
    if (!(await deps.posts.exists(workspaceId, date, slot))) throw new ApiError('Não há um post salvo nesse dia e posição. Salve o post no calendário antes de ligar.', 404);
    const other = await deps.posts.linkedTo(workspaceId, date, slot);
    if (other && other.pieceId !== piece.id) {
      throw new ApiError(`Esse post já está ligado à peça "${other.pieceTitulo}" do funil "${other.funnelTitulo}". Desligue essa peça antes, porque um post serve a uma peça só.`, 409);
    }
  }

  const updated = await deps.funnels.linkPost(workspaceId, id, piece.id, request.post);
  if (!updated) throw new ApiError('Peça não encontrada neste funil.', 404);
  return updated;
}
