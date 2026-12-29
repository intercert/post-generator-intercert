// A frente de ENVIO do funil: escolhe as peças do Instagram que o dono quer mandar para a agência e monta UM pedido com
// as tarefas na ordem do funil (um `post` do Redator e a `revisao` do Revisor de marca para cada peça). Só PLANEJA
// (AD-8): o pedido nasce `planejado` e nada roda aqui; o dono manda executar em Pedidos, que é onde a IA custa. Peça de
// apoio (isca, mensagem, página) nunca vira pedido: ela tem texto próprio (`funnel-copy.ts`).
// Puro: os repositórios entram por parâmetro, então os testes não usam banco, rede nem chave de API. Tudo por empresa
// (INV-3): o funil vem de `FunnelRepo.find(workspaceId, id)`, que não enxerga linha de outra empresa.
import { ApiError } from '@/lib/api-error';
import { buildTasks, parseBriefing, type PostPlan } from '@/lib/agents/coordinator';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import {
  FUNNEL_STAGE_LABEL,
  FUNNEL_LIMITS,
  MAX_FUNNEL_PIECES,
  MAX_SEND_PIECES,
  isFunnelStage,
  isInstagramPiece,
  type FunnelPieceView,
  type FunnelStage,
  type FunnelView
} from '@/lib/agents/funnel-types';
import type { OrderRepo } from '@/lib/agents/order-repo';
import type { PlannedTask, PostTaskInput } from '@/lib/agents/order-types';
import type { Briefing } from '@/lib/agents/task-types';

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const oneLine = (s: string) => s.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim();
const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Um id que vem da URL (funil ou peça): só confere o formato para não consultar o banco à toa. */
export function parseFunnelId(value: unknown): string {
  if (typeof value !== 'string' || !SAFE_ID.test(value)) throw new ApiError('Funil não encontrado.', 404);
  return value;
}

export function parsePieceId(value: unknown): string {
  if (typeof value !== 'string' || !SAFE_ID.test(value)) throw new ApiError('Peça não encontrada neste funil.', 404);
  return value;
}

// ---------------------------------------------------------------- o pedido do dono

/** O que o dono pede ao enviar: peças escolhidas, uma etapa inteira ou (sem nada) todas as peças do Instagram. */
export interface SendSelection {
  pecaIds?: string[];
  etapa?: FunnelStage;
}

/** Lê o corpo da rota. Corpo vazio vale "tudo"; escolher peças e etapa ao mesmo tempo é ambíguo e vira 400. */
export function parseSendBody(raw: unknown): SendSelection {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) throw new ApiError('Corpo da requisição inválido. Envie um JSON.', 400);
  const r = raw as Record<string, unknown>;
  let pecaIds: string[] | undefined;
  if (r.pecaIds !== undefined && r.pecaIds !== null) {
    if (!Array.isArray(r.pecaIds) || r.pecaIds.some((id) => typeof id !== 'string' || !SAFE_ID.test(id))) throw new ApiError('Lista de peças inválida.', 400);
    pecaIds = [...new Set(r.pecaIds as string[])];
    if (pecaIds.length === 0) throw new ApiError('Escolha ao menos uma peça para enviar.', 400);
    if (pecaIds.length > MAX_FUNNEL_PIECES) throw new ApiError(`Um funil tem no máximo ${MAX_FUNNEL_PIECES} peças.`, 400);
  }
  let etapa: FunnelStage | undefined;
  if (r.etapa !== undefined && r.etapa !== null && r.etapa !== '') {
    if (!isFunnelStage(r.etapa)) throw new ApiError('Etapa inválida. Use atracao, interesse, decisao ou relacionamento.', 400);
    etapa = r.etapa;
  }
  if (pecaIds && etapa) throw new ApiError('Escolha as peças ou uma etapa, não as duas.', 400);
  return { ...(pecaIds ? { pecaIds } : {}), ...(etapa ? { etapa } : {}) };
}

// ---------------------------------------------------------------- escolher as peças

export interface PieceSelection {
  /** As peças do Instagram que vão agora, na ordem do funil (no máximo `MAX_SEND_PIECES`). */
  enviar: FunnelPieceView[];
  /** Peças do Instagram escolhidas que já tinham pedido (não duplicam). */
  jaEnviadas: number;
  /** Peças de apoio escolhidas: nunca viram pedido. */
  ignoradas: number;
  /** Peças do Instagram que passaram do limite de um envio e ficam para o próximo. */
  restantes: number;
}

/**
 * Decide quais peças vão para o pedido. `pecaIds` com id que não é deste funil é 404 (peça de outro funil ou de outra
 * empresa nunca aparece aqui). Sem `pecaIds` e sem `etapa` valem todas as peças do Instagram que ainda não têm pedido.
 */
export function selectPieces(funnel: FunnelView, selection: SendSelection): PieceSelection {
  const ordered = [...funnel.pecas].sort((a, b) => a.ordem - b.ordem);
  let chosen: FunnelPieceView[];
  if (selection.pecaIds) {
    const byId = new Map(ordered.map((p) => [p.id, p]));
    const missing = selection.pecaIds.some((id) => !byId.has(id));
    if (missing) throw new ApiError('Peça não encontrada neste funil.', 404);
    const wanted = new Set(selection.pecaIds);
    chosen = ordered.filter((p) => wanted.has(p.id));
  } else if (selection.etapa) {
    chosen = ordered.filter((p) => p.etapa === selection.etapa);
  } else {
    chosen = ordered;
  }

  // Sem escolha explícita as peças de apoio nem entram na conta: só contam como ignoradas quando o dono as pediu
  const explicit = Boolean(selection.pecaIds || selection.etapa);
  const support = chosen.filter((p) => !isInstagramPiece(p.tipo));
  const instagram = chosen.filter((p) => isInstagramPiece(p.tipo));
  const pending = instagram.filter((p) => !p.requestId);
  const enviar = pending.slice(0, MAX_SEND_PIECES);
  return { enviar, jaEnviadas: instagram.length - pending.length, ignoradas: explicit ? support.length : 0, restantes: pending.length - enviar.length };
}

// ---------------------------------------------------------------- montar o pedido

/** "dia 12 do funil": o prazo de cada post (o dia em que a peça entra no funil). */
export const pieceDeadline = (piece: FunnelPieceView): string => `dia ${piece.dia} do funil`;

/** O ângulo de uma peça: a etapa, o que a etapa busca e a chamada para agir. Vai para o Redator como contexto. */
export function pieceAngle(funnel: FunnelView, piece: FunnelPieceView): string {
  const stage = funnel.etapas.find((s) => s.etapa === piece.etapa);
  const cta = oneLine(piece.cta);
  const head = `Etapa ${FUNNEL_STAGE_LABEL[piece.etapa]}${stage?.objetivo ? `: ${oneLine(stage.objetivo)}` : ''}`;
  return clip(`${head}${cta ? ` · CTA: ${cta}` : ''}`, 300);
}

/** O briefing do pedido: o que o dono disse ao pedir o funil, sem inventar nada. O título do pedido sai do tema. */
export function funnelBriefing(funnel: FunnelView): Briefing {
  const b = funnel.briefing;
  const observacoes = [b.oferta ? `Oferta do funil: ${oneLine(b.oferta)}.` : '', b.observacoes ? b.observacoes.replace(CONTROL_CHARS, '').trim() : ''].filter(Boolean).join(' ');
  return parseBriefing({
    objetivo: clip(oneLine(b.objetivo) || oneLine(funnel.titulo), 300),
    tema: clip(`Funil: ${oneLine(funnel.titulo)}`, 200),
    ...(b.publico ? { publico: clip(oneLine(b.publico), 200) } : {}),
    prazo: `Funil de ${b.duracaoDias} dias`,
    ...(observacoes ? { observacoes: clip(observacoes, 1000) } : {})
  });
}

/** As tarefas do pedido, na ordem do funil: post e revisão de cada peça, em pares (`buildTasks` do coordenador). */
export function buildFunnelTasks(funnel: FunnelView, briefing: Briefing, pieces: readonly FunnelPieceView[]): PlannedTask[] {
  const posts: PostPlan[] = pieces.map((p) => {
    // As peças do Instagram têm os mesmos nomes de formato do pedido (feed, carrossel, reel, story)
    if (!isInstagramPiece(p.tipo)) throw new ApiError('Este tipo de peça vira post pelo pedido à agência.', 422);
    return { tema: clip(oneLine(p.tema) || oneLine(p.titulo), FUNNEL_LIMITS.tema), angulo: pieceAngle(funnel, p), curto: FUNNEL_STAGE_LABEL[p.etapa], formato: p.tipo };
  });
  const tasks = buildTasks(briefing, posts);
  // O prazo é de cada peça (o dia do funil), não o do pedido
  let next = 0;
  return tasks.map((task) => {
    if (task.kind !== 'post') return task;
    const piece = pieces[next++];
    const input: PostTaskInput = { ...(task.input as PostTaskInput), prazo: pieceDeadline(piece) };
    return { ...task, input };
  });
}

// ---------------------------------------------------------------- enviar

export interface SendDeps {
  funnels: FunnelRepo;
  orders: OrderRepo;
}

export interface SendResult {
  requestId: string;
  /** Quantas peças foram para o pedido agora. */
  enviadas: number;
  /** Quantas das escolhidas já tinham ido antes (não entram de novo). */
  jaEnviadas: number;
  /** Peças de apoio escolhidas: elas não viram pedido. */
  ignoradas: number;
  /** Peças do Instagram que ficaram para um próximo envio (limite de um pedido). */
  restantes: number;
  avisos: string[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Manda as peças escolhidas para a agência: cria o pedido (`planejado`, nada roda) e grava o id nas peças. O funil precisa
 * estar aprovado; reenvio não duplica o que já foi.
 */
export async function sendFunnelPieces(deps: SendDeps, workspaceId: string, funnelId: string, selection: SendSelection = {}): Promise<SendResult> {
  const funnel = await deps.funnels.find(workspaceId, funnelId);
  if (!funnel) throw new ApiError('Funil não encontrado.', 404);
  if (funnel.estado === 'arquivado') throw new ApiError('Este funil está arquivado; não dá para enviar peças.', 409);
  if (funnel.estado !== 'aprovado') throw new ApiError('Aprove o funil na caixa de Aprovações antes de enviar as peças.', 422);

  const picked = selectPieces(funnel, selection);
  if (picked.enviar.length === 0) {
    if (picked.jaEnviadas > 0) throw new ApiError(`${plural(picked.jaEnviadas, 'peça já foi enviada', 'peças já foram enviadas')} à agência; não há nada novo para enviar.`, 409);
    throw new ApiError('Não há peça do Instagram para enviar. Isca, mensagem e página têm texto próprio e não viram pedido.', 422);
  }

  const briefing = funnelBriefing(funnel);
  const tasks = buildFunnelTasks(funnel, briefing, picked.enviar);
  const requestId = await deps.orders.createRequest(workspaceId, briefing, tasks);
  const marked = await deps.funnels.markSent(workspaceId, funnel.id, picked.enviar.map((p) => p.id), requestId);

  // Outro envio ao mesmo tempo pegou estas peças primeiro: este pedido ficaria duplicado, então é cancelado
  if (marked === 0) {
    await deps.orders.cancel(workspaceId, requestId, new Date()).catch(() => undefined);
    throw new ApiError('Estas peças acabaram de ser enviadas por outro pedido. Atualize a tela.', 409);
  }

  const avisos: string[] = [];
  if (marked < picked.enviar.length) avisos.push(`${plural(picked.enviar.length - marked, 'peça já tinha', 'peças já tinham')} ido em outro pedido ao mesmo tempo. Se o pedido novo repetir algum post, cancele o que sobrar em “Pedir à equipe”, no Criar post.`);
  if (picked.restantes > 0) avisos.push(`Um pedido leva no máximo ${MAX_SEND_PIECES} peças; ${plural(picked.restantes, 'peça ficou', 'peças ficaram')} para o próximo envio.`);
  if (picked.jaEnviadas > 0) avisos.push(`${plural(picked.jaEnviadas, 'peça já tinha', 'peças já tinham')} ido antes e não foi repetida.`);
  if (picked.ignoradas > 0) avisos.push(`${plural(picked.ignoradas, 'peça de apoio não vira', 'peças de apoio não viram')} pedido: o texto delas se escreve na própria peça.`);
  return { requestId, enviadas: marked, jaEnviadas: picked.jaEnviadas, ignoradas: picked.ignoradas, restantes: picked.restantes, avisos };
}
