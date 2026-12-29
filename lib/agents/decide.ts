// O dono decide o que está na caixa de Aprovações. Puro: os repositórios entram por parâmetro (testes usam os de memória).
//
// Regra fixa (AD-8): aprovar NUNCA publica por conta própria. Uma tarefa só muda de estado e ganha `decididaEm`; a ÚNICA
// exceção é o plano do Gerente de publicação (`publicacao`), cuja aprovação, que é o clique do dono, chama o fluxo
// existente de agendar de `lib/publishing/` (o job publica na hora marcada). Uma sugestão do
// Estrategista vira o rascunho no calendário pela regra que já existe em `suggestions.ts` (que também decide o dia cheio).
// O funil (`funil`) só muda de estado junto com a tarefa: aprovar o deixa `aprovado`, recusar o `arquivado`; enviar as
// peças à agência é outro clique do dono (`/api/agentes/funil/[id]/enviar`).
import { BATCH_MAX } from '@/lib/agents/decide-limits';
import { ApiError } from '@/lib/api-error';
import { isTaskKind, parseItemId, type InboxOrigin, type InboxRef, type TaskRow } from '@/lib/agents/inbox';
import { presentTask } from '@/lib/agents/inbox-view';
import { nextStepOfTask, type NextStep } from '@/lib/agents/next-step';
import { proposeLesson } from '@/lib/agents/lessons';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import { readFunnelId } from '@/lib/agents/funnel-task';
import type { MemoryRepo } from '@/lib/agents/memory';
import { decideSuggestion, parseEdit, type SuggestionRepo, type SuggestionView } from '@/lib/agents/suggestions';
import type { TaskKind } from '@/lib/agents/task-types';
import { quandoFromLocalInput, readPlan } from '@/lib/agents/publication-plan';
import type { Slot } from '@/lib/calendar';

export type Action = 'aprovar' | 'recusar';

export const NOTE_MAX = 500;
export { BATCH_MAX };
export const POST_EDIT_LIMITS = { titulo: 200, legenda: 2200 } as const;

export interface TaskDecisionData {
  estado: 'aprovada' | 'recusada';
  nota: string | null;
  decididaEm: Date;
  /** Quando o dono editou o rascunho antes de aprovar, o `output` novo. */
  output?: unknown;
}

export interface TaskRepo {
  find(workspaceId: string, id: string): Promise<TaskRow | null>;
  /** Grava só se a tarefa ainda está em `aguardando_aprovacao` (atômico). Devolve a linha nova, ou null se já tinha sido decidida. */
  decide(workspaceId: string, id: string, data: TaskDecisionData): Promise<TaskRow | null>;
}

/**
 * O fluxo EXISTENTE de aprovar e agendar de `lib/publishing/schedule.ts`, como a decisão o enxerga. Só `aprovar` de uma
 * tarefa `publicacao` o chama (AD-8: o clique do dono). Quem o monta é `publication-plan-repo.ts`; os testes põem um falso.
 */
export interface PublicationScheduler {
  /** Aprova o post e o deixa agendado para `quando` (ISO 8601). Lança ApiError com o motivo quando o fluxo recusa. */
  agendar(workspaceId: string, args: { date: string; slot: Slot; quando: string; story: boolean }): Promise<{ id: string; agendadaPara: string | null }>;
  /** Devolve o agendamento a `aprovada` (só quando a decisão da tarefa não pôde ser gravada depois de agendar). */
  desfazer(workspaceId: string, publicationId: string): Promise<void>;
}

export interface DecideDeps {
  tasks: TaskRepo;
  suggestions: SuggestionRepo;
  /** Só a decisão de uma tarefa `publicacao` usa. */
  publicacao?: PublicationScheduler;
  /** Só a decisão de uma tarefa `funil` usa: aprovar deixa o funil `aprovado`, recusar o `arquiva`. */
  funnels?: FunnelRepo;
  /** A memória do cliente: uma recusa com motivo propõe uma lição (nunca ativa; o dono decide). Sem ela, nada é proposto. */
  memory?: MemoryRepo;
  now?: () => Date;
}

export interface DecisionResult {
  id: string;
  origem: InboxOrigin;
  estado: 'aprovada' | 'recusada';
  /** 'Abrir no Criar post', quando aprovar deixou algo para abrir lá. */
  href: string | null;
  /** O próximo passo que o `href` não diz sozinho (gerar a arte, publicar, ver o agendamento). */
  proximo?: NextStep;
}

const withNext = (result: DecisionResult, proximo: NextStep | null): DecisionResult => (proximo ? { ...result, proximo } : result);

/** Edição do texto de um post antes de aprovar. */
export interface PostEdit {
  titulo?: string;
  legenda?: string;
}

const clean = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '');

/** O motivo da recusa (opcional): texto aparado e limitado; vazio vira null. */
export function parseMotivo(raw: unknown): string | null {
  return clean(raw, NOTE_MAX).replace(/\s+/g, ' ') || null;
}

export function parsePostEdit(raw: unknown): PostEdit {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : null;
  if (!r) throw new ApiError('Envie a edição em "edicao".', 400);
  const titulo = clean(r.titulo, POST_EDIT_LIMITS.titulo).replace(/\s+/g, ' ');
  const legenda = clean(r.legenda, POST_EDIT_LIMITS.legenda);
  if (r.titulo !== undefined && !titulo) throw new ApiError('O título do post não pode ficar vazio.', 400);
  if (r.legenda !== undefined && !legenda) throw new ApiError('A legenda do post não pode ficar vazia.', 400);
  if (r.titulo === undefined && r.legenda === undefined) throw new ApiError('Mude o título ou a legenda para editar.', 400);
  return { ...(r.titulo !== undefined ? { titulo } : {}), ...(r.legenda !== undefined ? { legenda } : {}) };
}

/** Troca título/legenda no `output` da tarefa, onde o agente os guardou (em `texto`, `rascunho` ou na raiz). */
export function applyPostEdit(output: unknown, edit: PostEdit): Record<string, unknown> {
  const root = typeof output === 'object' && output !== null && !Array.isArray(output) ? { ...(output as Record<string, unknown>) } : {};
  const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
  const key = isObj(root.texto) ? 'texto' : isObj(root.rascunho) ? 'rascunho' : 'titulo' in root || 'legenda' in root ? null : 'texto';
  if (key === null) return { ...root, ...edit };
  return { ...root, [key]: { ...(isObj(root[key]) ? (root[key] as Record<string, unknown>) : {}), ...edit } };
}

/** O horário que o dono escolheu para o plano: `{ quando }` em ISO 8601 com fuso, ou o valor de um campo de data e hora. */
export function parsePublicationEdit(raw: unknown): string {
  const r = typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  const value = typeof r?.quando === 'string' ? r.quando.trim() : '';
  const local = quandoFromLocalInput(value);
  if (local) return local;
  // Sem fuso o instante dependeria do servidor: só vale com Z ou desvio
  if (value && /(Z|[+-]\d{2}:?\d{2})$/.test(value) && Number.isFinite(Date.parse(value))) return value;
  throw new ApiError('Escolha a data e a hora de publicação.', 400);
}

const INCOMPLETE_PLAN_NOTE = 'O plano de publicação está incompleto. Recuse-o e peça um novo no Calendário.';

/**
 * Aprovar um plano de publicação (único lugar onde a caixa chama o agendador). A ordem importa: primeiro o fluxo existente
 * de agendar, com as mesmas travas de hoje; se ele recusar, a tarefa continua `aguardando_aprovacao` e nada é gravado. Só
 * depois a tarefa vira `aprovada`.
 */
async function approvePublication(deps: DecideDeps, workspaceId: string, row: TaskRow, id: string, arg: { edicao?: unknown }): Promise<DecisionResult> {
  const plan = readPlan(row.output);
  if (!plan) throw new ApiError(INCOMPLETE_PLAN_NOTE, 422);
  const quando = arg.edicao === undefined ? plan.quando : parsePublicationEdit(arg.edicao);
  if (!deps.publicacao) throw new ApiError('O agendamento não está disponível agora. Tente de novo em instantes.', 503);

  let scheduled: { id: string; agendadaPara: string | null };
  try {
    scheduled = await deps.publicacao.agendar(workspaceId, { date: plan.date, slot: plan.slot, quando, story: plan.story === true });
  } catch (error) {
    // O fluxo recusou (conta vencida, horário passado, já publicado...): o motivo vai ao dono, a tarefa não muda
    if (error instanceof ApiError) throw new ApiError(error.message, error.status === 400 ? 422 : error.status);
    throw error;
  }

  const saved = await deps.tasks.decide(workspaceId, id, {
    estado: 'aprovada',
    nota: null,
    decididaEm: (deps.now ?? (() => new Date()))(),
    ...(quando !== plan.quando ? { output: { ...(row.output as Record<string, unknown>), quando } } : {})
  });
  if (!saved) {
    // Outra decisão chegou entre agendar e gravar: não deixa o agendamento órfão
    await deps.publicacao.desfazer(workspaceId, scheduled.id).catch(() => undefined);
    throw new ApiError('Esta tarefa acabou de ser decidida por outra pessoa. O agendamento foi desfeito.', 409);
  }
  return withNext({ id: `tarefa:${id}`, origem: 'tarefa', estado: 'aprovada', href: null }, nextStepOfTask('publicacao', id, row.output));
}

function refOf(id: unknown): InboxRef {
  const ref = parseItemId(id);
  if (!ref) throw new ApiError('Item inválido.', 400);
  return ref;
}

/**
 * Depois de a recusa já estar gravada, propõe guardar o motivo como lição (`ativo: false`: só vale quando o dono aceita).
 * A memória NUNCA derruba a recusa: qualquer erro daqui é engolido.
 */
async function learnFromRefusal(deps: DecideDeps, workspaceId: string, motivo: string | null): Promise<void> {
  if (!deps.memory || !motivo) return;
  try {
    await proposeLesson(deps.memory, workspaceId, motivo);
  } catch {
    // a recusa já foi gravada; sem a lição o dono só perde a sugestão
  }
}

/**
 * Decide uma tarefa `funil`: o funil e a tarefa mudam juntos. O funil muda primeiro e, se a gravação da tarefa perder a
 * corrida (outra decisão chegou antes), volta ao estado em que estava. Aprovar nunca envia nada à agência (AD-8).
 */
async function decideFunnel(deps: DecideDeps, workspaceId: string, row: TaskRow, id: string, action: Action, arg: { motivo?: unknown }): Promise<DecisionResult> {
  if (!deps.funnels) throw new ApiError('O funil não está disponível agora. Tente de novo em instantes.', 503);
  const funnelId = readFunnelId(row.output);
  const funnel = funnelId ? await deps.funnels.find(workspaceId, funnelId) : null;
  // Recusar sempre vale (é como se tira da caixa uma tarefa cujo funil sumiu); aprovar precisa de um funil vivo
  if (action === 'aprovar') {
    if (!funnel) throw new ApiError('O funil desta tarefa não foi encontrado. Recuse a tarefa para tirá-la da caixa.', 404);
    if (funnel.estado === 'arquivado') throw new ApiError('Este funil está arquivado. Recuse a tarefa para tirá-la da caixa.', 409);
  }
  const target = action === 'aprovar' ? 'aprovado' : 'arquivado';
  const changed = funnel && funnelId && funnel.estado !== target ? await deps.funnels.updateMeta(workspaceId, funnelId, { estado: target }) : null;

  const saved = await deps.tasks.decide(workspaceId, id, {
    estado: action === 'aprovar' ? 'aprovada' : 'recusada',
    nota: action === 'recusar' ? parseMotivo(arg.motivo) : null,
    decididaEm: (deps.now ?? (() => new Date()))()
  });
  if (!saved) {
    if (changed && funnel && funnelId) await deps.funnels.updateMeta(workspaceId, funnelId, { estado: funnel.estado }).catch(() => undefined);
    throw new ApiError('Esta tarefa acabou de ser decidida por outra pessoa.', 409);
  }
  // O motivo de uma recusa ensina o gosto do cliente (a lição só vale se o dono a guardar)
  if (action === 'recusar') await learnFromRefusal(deps, workspaceId, saved.nota ?? parseMotivo(arg.motivo));
  const href = action === 'aprovar' ? presentTask('funil', saved.titulo, saved.output).href : null;
  return { id: `tarefa:${id}`, origem: 'tarefa', estado: saved.estado === 'aprovada' ? 'aprovada' : 'recusada', href };
}

const NOT_FOUND = 'Item não encontrado. Ele pode já ter sido decidido ou removido.';

function alreadyDecided(row: Pick<TaskRow, 'estado'>): ApiError {
  if (row.estado === 'aprovada') return new ApiError('Esta tarefa já foi aprovada.', 409);
  if (row.estado === 'recusada') return new ApiError('Esta tarefa já foi recusada.', 409);
  return new ApiError('Esta tarefa não está esperando a sua decisão.', 409);
}

async function decideTask(deps: DecideDeps, workspaceId: string, id: string, action: Action, arg: { edicao?: unknown; motivo?: unknown }): Promise<DecisionResult> {
  const row = await deps.tasks.find(workspaceId, id);
  if (!row) throw new ApiError(NOT_FOUND, 404);
  if (row.estado !== 'aguardando_aprovacao') throw alreadyDecided(row);

  if (action === 'aprovar' && row.kind === 'publicacao') return approvePublication(deps, workspaceId, row, id, arg);
  if (row.kind === 'funil') {
    if (action === 'aprovar' && arg.edicao !== undefined) throw new ApiError('O funil se ajusta na tela do funil, antes de aprovar.', 400);
    return decideFunnel(deps, workspaceId, row, id, action, arg);
  }

  let output: unknown;
  if (action === 'aprovar' && arg.edicao !== undefined) {
    if (row.kind !== 'post') throw new ApiError('Só o texto de um post pode ser editado antes de aprovar.', 400);
    output = applyPostEdit(row.output, parsePostEdit(arg.edicao));
  }

  const saved = await deps.tasks.decide(workspaceId, id, {
    estado: action === 'aprovar' ? 'aprovada' : 'recusada',
    nota: action === 'recusar' ? parseMotivo(arg.motivo) : null,
    decididaEm: (deps.now ?? (() => new Date()))(),
    ...(output !== undefined ? { output } : {})
  });
  // Outra decisão chegou entre a leitura e a gravação
  if (!saved) throw new ApiError('Esta tarefa acabou de ser decidida por outra pessoa.', 409);
  // Só o texto e a arte ensinam algo sobre o gosto do cliente; pauta, revisão e plano não
  if (action === 'recusar' && (row.kind === 'post' || row.kind === 'arte')) await learnFromRefusal(deps, workspaceId, saved.nota ?? parseMotivo(arg.motivo));

  const href = action === 'aprovar' && isTaskKind(saved.kind) && saved.kind === 'post' ? presentTask('post', saved.titulo, saved.output).href : null;
  const result: DecisionResult = { id: `tarefa:${id}`, origem: 'tarefa', estado: saved.estado === 'aprovada' ? 'aprovada' : 'recusada', href };
  return withNext(result, action === 'aprovar' ? nextStepOfTask(saved.kind, id, saved.output) : null);
}

/** Aprovar uma sugestão cria só o rascunho no calendário; o endereço leva ao dia, onde o dono gera o post. */
const suggestionHref = (s: SuggestionView): string | null => (s.status === 'aprovada' ? `/?data=${s.date}&pos=${s.slot}` : null);

async function decideOneSuggestion(deps: DecideDeps, workspaceId: string, id: string, action: Action, arg: { edicao?: unknown; motivo?: unknown }): Promise<DecisionResult> {
  const decision = action === 'recusar' ? ({ acao: 'recusar' } as const) : arg.edicao === undefined ? ({ acao: 'aprovar' } as const) : ({ acao: 'aprovar', edicao: parseEdit(arg.edicao) } as const);
  const view = await decideSuggestion(deps.suggestions, workspaceId, id, decision);
  if (action === 'recusar') await learnFromRefusal(deps, workspaceId, parseMotivo(arg.motivo));
  return { id: `sugestao:${id}`, origem: 'sugestao', estado: view.status === 'aprovada' ? 'aprovada' : 'recusada', href: suggestionHref(view) };
}

/** `aprovar(item, edicao?)`: o item é o id da caixa (`tarefa:…` ou `sugestao:…`). */
export async function aprovar(deps: DecideDeps, workspaceId: string, itemId: unknown, edicao?: unknown): Promise<DecisionResult> {
  const ref = refOf(itemId);
  return ref.origem === 'tarefa' ? decideTask(deps, workspaceId, ref.id, 'aprovar', { edicao }) : decideOneSuggestion(deps, workspaceId, ref.id, 'aprovar', { edicao });
}

/** `recusar(item, motivo?)`. O motivo fica na nota da tarefa; a sugestão do Estrategista não guarda motivo (ele só alimenta a lição da memória). */
export async function recusar(deps: DecideDeps, workspaceId: string, itemId: unknown, motivo?: unknown): Promise<DecisionResult> {
  const ref = refOf(itemId);
  return ref.origem === 'tarefa' ? decideTask(deps, workspaceId, ref.id, 'recusar', { motivo }) : decideOneSuggestion(deps, workspaceId, ref.id, 'recusar', { motivo });
}

// ---------------------------------------------------------------------------------------------------------------------
// Em lote
// ---------------------------------------------------------------------------------------------------------------------

export interface BatchResult {
  id: string;
  ok: boolean;
  estado?: 'aprovada' | 'recusada';
  href?: string | null;
  proximo?: NextStep;
  erro?: string;
  status?: number;
}

export interface BatchRequest {
  acao: Action;
  ids: string[];
  motivo: string | null;
}

/**
 * Lê o corpo de `POST /api/agentes/aprovacoes/lote`: `{ acao, ids, confirmar: true, motivo? }`. Sem `confirmar: true` o lote
 * é recusado: não existe "aprovar tudo" automático, o dono escolhe os itens e confirma.
 */
export function parseBatch(body: Record<string, unknown>): BatchRequest {
  if (body.acao !== 'aprovar' && body.acao !== 'recusar') throw new ApiError('Ação inválida. Use "aprovar" ou "recusar".', 400);
  if (body.confirmar !== true) throw new ApiError('Confirme a decisão em lote com "confirmar": true.', 400);
  if (!Array.isArray(body.ids) || body.ids.length === 0) throw new ApiError('Escolha ao menos um item.', 400);
  if (body.ids.length > BATCH_MAX) throw new ApiError(`Escolha no máximo ${BATCH_MAX} itens por vez.`, 400);
  const ids = body.ids.map((id) => {
    refOf(id);
    return id as string;
  });
  if (new Set(ids).size !== ids.length) throw new ApiError('Há itens repetidos na seleção.', 400);
  return { acao: body.acao, ids, motivo: parseMotivo(body.motivo) };
}

async function kindOf(deps: DecideDeps, workspaceId: string, ref: InboxRef): Promise<TaskKind | null> {
  if (ref.origem === 'sugestao') return (await deps.suggestions.find(workspaceId, ref.id)) ? 'pauta' : null;
  const row = await deps.tasks.find(workspaceId, ref.id);
  return row && isTaskKind(row.kind) ? row.kind : null;
}

/**
 * Decide vários itens do MESMO tipo. Cada item é decidido por si: um que já foi decidido (409) ou cujo dia está cheio não
 * derruba os outros; a resposta diz o que aconteceu com cada um. Tipos misturados recusam o lote inteiro (400), antes de
 * mudar qualquer coisa.
 */
export async function decideBatch(deps: DecideDeps, workspaceId: string, request: BatchRequest): Promise<BatchResult[]> {
  const refs = request.ids.map(refOf);
  const kinds = await Promise.all(refs.map((ref) => kindOf(deps, workspaceId, ref)));
  const found = new Set(kinds.filter((k): k is TaskKind => k !== null));
  if (found.size > 1) throw new ApiError('Escolha itens do mesmo tipo para decidir de uma vez.', 400);

  const results: BatchResult[] = [];
  // Em sequência: aprovar duas sugestões para o mesmo dia precisa ver a vaga que a primeira ocupou
  for (const [i, id] of request.ids.entries()) {
    if (kinds[i] === null) {
      results.push({ id, ok: false, erro: NOT_FOUND, status: 404 });
      continue;
    }
    try {
      const r = request.acao === 'aprovar' ? await aprovar(deps, workspaceId, id) : await recusar(deps, workspaceId, id, request.motivo);
      results.push({ id, ok: true, estado: r.estado, href: r.href, ...(r.proximo ? { proximo: r.proximo } : {}) });
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      results.push({ id, ok: false, erro: error.message, status: error.status });
    }
  }
  return results;
}
