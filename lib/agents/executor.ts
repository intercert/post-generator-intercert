// A execução de um pedido: roda as tarefas pendentes, uma a uma, na ordem do plano. O Redator (`post`) escreve título,
// legenda e hashtags com o que a geração de posts já tem (`lib/generate/`: prompt da marca e `parsePost`); o Revisor de
// marca (`revisao`) confere esse texto. Cada tarefa termina em `aguardando_aprovacao` ou `aprovada` conforme a autonomia
// (`needsApproval`: post e pauta SEMPRE esperam o dono, AD-8) ou em `falhou` com uma nota curta, nunca com chave nem stack.
// NÃO gera imagem (custa caro): o rascunho guarda o tema e o formato, e o dono gera a arte no Criar post.
// Sem Next e sem banco: o repositório e a IA entram por parâmetro, então os testes não usam rede, banco nem chave de API.
import type { ProviderId } from '@/lib/ai-clients';
import type { CompleteArgs, CompleteResult } from '@/lib/ai/complete';
import { ApiError } from '@/lib/api-error';
import { needsApproval } from '@/lib/agents/autonomy';
import { CAROUSEL_INSTRUCTION, parseSlides, slideLines } from '@/lib/agents/carousel';
import { extractHashtags, parseReviewPost, reviewBrand } from '@/lib/agents/brand-reviewer';
import { asRecord, asText, isFormat, readPostDraft } from '@/lib/agents/order-output';
import type { BriefingFormat, PostDraft, PostTaskInput, ReviewOutput, ReviewTaskInput } from '@/lib/agents/order-types';
import { deriveRequestState } from '@/lib/agents/request-view';
import type { AutonomyLevel, RequestState, TaskState } from '@/lib/agents/task-types';
import { DEFAULT_BRAND, type Brand } from '@/lib/brand';
import { getFormat } from '@/lib/formats';
import { parsePost } from '@/lib/generate/parse-post';
import { buildSystemPrompt, userMessage } from '@/lib/generate/system-prompt';
import type { PostRequest, RecentPost, Variety } from '@/lib/generate/types';

/** Uma tarefa em andamento há mais que isto é de uma execução que morreu (servidor reiniciado): pode ser refeita. */
export const STALE_MS = 10 * 60 * 1000;

/** Quantas vezes o Redator tenta de novo quando a IA responde algo que não é um post válido. */
const POST_ATTEMPTS = 2;

/** Formato do Instagram usado para escrever cada formato do briefing (a arte é escolhida depois, no Criar post). */
export const FORMAT_ID_OF: Record<BriefingFormat, string> = {
  feed: 'instagram-feed-quadrado',
  carrossel: 'instagram-feed-retrato',
  reel: 'instagram-feed-retrato',
  story: 'instagram-story'
};

export interface TaskRow {
  id: string;
  workspaceId: string;
  requestId: string | null;
  agent: string;
  kind: string;
  titulo: string;
  input: unknown;
  output: unknown;
  estado: TaskState;
  nota: string | null;
  createdAt: Date;
  updatedAt: Date;
  decididaEm: Date | null;
}

export interface RequestRow {
  id: string;
  workspaceId: string;
  titulo: string;
  briefing: unknown;
  estado: RequestState;
  createdAt: Date;
}

/** O que a execução precisa do banco. Toda consulta é por empresa (INV-3). */
export interface ExecutorRepo {
  findRequest(workspaceId: string, id: string): Promise<RequestRow | null>;
  listTasks(workspaceId: string, requestId: string): Promise<TaskRow[]>;
  /** Pega a tarefa para si, de uma vez só: de `pendente`, ou de `em_andamento` parada desde antes de `staleBefore`. */
  claimTask(workspaceId: string, taskId: string, staleBefore: Date): Promise<boolean>;
  finishTask(workspaceId: string, taskId: string, patch: { estado: TaskState; output?: unknown; nota?: string | null }): Promise<void>;
  setRequestState(workspaceId: string, id: string, estado: RequestState): Promise<void>;
  /** Volta as tarefas que falharam para a fila; devolve quantas. */
  requeueFailed(workspaceId: string, requestId: string): Promise<number>;
  autonomyOf(workspaceId: string, agent: string): Promise<AutonomyLevel>;
  /** A marca da empresa; nulo quando ainda não há uma salva. */
  loadBrand(workspaceId: string): Promise<Brand | null>;
}

export interface ExecutorDeps {
  repo: ExecutorRepo;
  workspaceId: string;
  /** `completeText` (lib/ai/complete.ts) ou um simulado nos testes. */
  complete: (args: CompleteArgs) => Promise<CompleteResult>;
  /** A IA preferida para escrever o post. */
  provider: ProviderId;
  /** Quais IAs têm chave (para o Revisor); padrão: as do ambiente. */
  configured?: Record<ProviderId, boolean>;
  /** Enquadramentos de foto para variar o prompt (o texto não depende deles); padrão: um só, neutro. */
  framings?: readonly string[];
  /** Posts recentes da empresa, para o texto não repetir layout e título. */
  recentPosts?: readonly RecentPost[];
  /** O bloco da memória do cliente (`memoryBlock`), só com o que o dono deixou ligado. Vazio ou ausente: nada muda no prompt. */
  memoria?: string;
  now?: () => Date;
}

export interface ExecuteResult {
  executadas: number;
  falhas: number;
  /** Por que a execução parou antes de acabar (ex.: teto diário de gasto); nulo quando seguiu até o fim. */
  interrompida: string | null;
}

/** Erro cuja mensagem já é segura e em português para ir à nota da tarefa. */
export class TaskError extends Error {
  constructor(
    message: string,
    /** O problema vale para todas as próximas tarefas (teto diário de gasto): a execução para aqui. */
    readonly stopAll = false
  ) {
    super(message);
  }
}

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/**
 * A nota de uma tarefa que falhou. Nunca repassa a mensagem de um provedor ou do banco (ela pode carregar chave, endereço
 * ou usuário): só as mensagens que o próprio app escreveu (ApiError, TaskError e a falta de IA configurada).
 */
export function failureNote(error: unknown, fallback: string): string {
  if (error instanceof ApiError || error instanceof TaskError) return clip(error.message, 300);
  if (error instanceof Error && error.message.startsWith('Nenhuma IA de texto está configurada')) return 'Nenhuma IA de texto está configurada. Adicione uma chave de API no servidor.';
  return fallback;
}

// ---------------------------------------------------------------- leitura do que está gravado


/** Lê o `input` de uma tarefa `post` sem confiar nele. */
export function readPostInput(value: unknown): PostTaskInput {
  const r = asRecord(value);
  const tema = asText(r.tema).trim();
  if (!tema) throw new TaskError('A tarefa está sem tema. Faça um novo pedido.');
  const opt = (k: string) => (asText(r[k]).trim() ? { [k]: asText(r[k]).trim() } : {});
  return {
    ordem: typeof r.ordem === 'number' ? r.ordem : 0,
    tema,
    angulo: asText(r.angulo).trim(),
    formato: isFormat(r.formato) ? r.formato : 'feed',
    objetivo: asText(r.objetivo).trim(),
    ...opt('publico'),
    ...opt('prazo'),
    ...opt('observacoes'),
    posicao: typeof r.posicao === 'number' ? r.posicao : 1,
    total: typeof r.total === 'number' ? r.total : 1
  };
}

export function readReviewInput(value: unknown): ReviewTaskInput {
  const r = asRecord(value);
  return { ordem: typeof r.ordem === 'number' ? r.ordem : 0, ...(asText(r.postTaskId) ? { postTaskId: asText(r.postTaskId) } : {}) };
}

const orderOf = (t: TaskRow): number => {
  const n = asRecord(t.input).ordem;
  return typeof n === 'number' ? n : Number.MAX_SAFE_INTEGER;
};

/** A ordem do plano; o que não traz a ordem vai para o fim, pela data de criação. */
export function sortTasks(tasks: readonly TaskRow[]): TaskRow[] {
  return [...tasks].sort((a, b) => orderOf(a) - orderOf(b) || a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
}

// ---------------------------------------------------------------- o Redator

/** "2026-12-24" vira "24 de dezembro de 2026"; texto livre ("até sexta") segue como o dono escreveu. */
export function prazoText(prazo: string | undefined): string {
  if (!prazo) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(prazo);
  if (!m) return prazo;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(date.getTime()) ? prazo : date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** O pedido ao Redator, no formato que a geração de posts já usa. */
export function buildPostRequest(input: PostTaskInput): PostRequest {
  const objetivo = [input.objetivo, input.angulo].filter(Boolean).join('. ');
  const detalhes = [
    input.total > 1 ? `Este é o post ${input.posicao} de ${input.total} de uma mesma campanha; ele precisa funcionar sozinho e combinar com os outros.` : '',
    input.publico ? `Público: ${input.publico}.` : '',
    input.observacoes ? `Observações do dono: ${input.observacoes}` : ''
  ]
    .filter(Boolean)
    .join(' ');
  return { topic: input.tema, objetivo, detalhes, dataPost: prazoText(input.prazo) };
}

interface Context {
  deps: ExecutorDeps;
  brand: Brand | null;
  /** As tarefas do pedido como estão agora (atualizadas a cada tarefa que termina). */
  tasks: TaskRow[];
}

async function runPost(ctx: Context, task: TaskRow): Promise<{ output: PostDraft }> {
  const input = readPostInput(task.input);
  const format = getFormat(FORMAT_ID_OF[input.formato]);
  if (!format) throw new TaskError('Formato do post indisponível.');
  const brand = ctx.brand ?? DEFAULT_BRAND;

  const siblings: RecentPost[] = ctx.tasks
    .filter((t) => t.id !== task.id && t.kind === 'post')
    .map((t) => readPostDraft(t.output))
    .filter((d): d is PostDraft => d !== null)
    .map((d) => ({ layout: d.layout, titulo: d.titulo.replace(/\*\*/g, ''), cena: '' }));
  const framings = ctx.deps.framings?.length ? ctx.deps.framings : ['framing that fits the theme'];
  const variety: Variety = { framing: framings[input.ordem % framings.length], recent: [...siblings, ...(ctx.deps.recentPosts ?? [])].slice(0, 6) };

  const carousel = input.formato === 'carrossel';
  const system = buildSystemPrompt(format, brand, variety, ctx.deps.memoria);
  let lastParse = false;
  for (let attempt = 1; attempt <= POST_ATTEMPTS; attempt++) {
    let answer: CompleteResult;
    try {
      answer = await ctx.deps.complete({
        task: 'texto-post',
        provider: ctx.deps.provider,
        system: carousel ? `${system}\n\n${CAROUSEL_INSTRUCTION}` : system,
        user: userMessage(buildPostRequest(input)),
        json: true,
        maxTokens: carousel ? 3000 : 1500,
        workspaceId: ctx.deps.workspaceId
      });
    } catch (error) {
      throw new TaskError(failureNote(error, 'A IA não conseguiu escrever o post agora. Tente de novo em instantes.'), error instanceof ApiError && error.status === 429);
    }
    try {
      const content = parsePost(answer.text, format, brand);
      const slides = carousel ? parseSlides(answer.text) : [];
      // Carrossel sem os slides não é um rascunho válido: tenta de novo
      if (carousel && !slides.length) {
        lastParse = true;
        continue;
      }
      return {
        output: {
          tema: input.tema,
          formato: input.formato,
          formatoId: format.id,
          layout: content.layout,
          eyebrow: content.eyebrow,
          titulo: content.titulo,
          subtitulo: content.subtitulo,
          itens: content.itens,
          cta: content.cta,
          legenda: content.legenda,
          hashtags: extractHashtags(content.legenda),
          provider: answer.provider,
          model: answer.model,
          ...(carousel ? { slides } : {})
        }
      };
    } catch {
      lastParse = true;
    }
  }
  throw new TaskError(lastParse ? 'A IA respondeu num formato que não deu para ler. Tente de novo.' : 'A IA não escreveu o post.');
}

// ---------------------------------------------------------------- o Revisor

async function runReview(ctx: Context, task: TaskRow): Promise<{ output: ReviewOutput }> {
  const input = readReviewInput(task.input);
  const postTask = ctx.tasks.find((t) => t.id === input.postTaskId);
  const delivered: TaskState[] = ['aguardando_aprovacao', 'aprovada'];
  const draft = postTask && delivered.includes(postTask.estado) ? readPostDraft(postTask.output) : null;
  if (!postTask || !draft) throw new TaskError('Não há um post entregue para revisar.');

  const post = parseReviewPost({ titulo: draft.titulo, legenda: draft.legenda, subtitulo: draft.subtitulo, eyebrow: draft.eyebrow, itens: draft.slides ? slideLines(draft.slides) : draft.itens, cta: draft.cta, formato: draft.formatoId });
  // O Revisor nunca lança por causa da IA: sem ela, só as regras automáticas rodam e o parecer diz isso
  const review = await reviewBrand(
    { brand: ctx.brand ?? DEFAULT_BRAND, post, provider: null, workspaceId: ctx.deps.workspaceId, brandConfigured: ctx.brand !== null, ...(ctx.deps.memoria ? { memoria: ctx.deps.memoria } : {}) },
    { complete: ctx.deps.complete, ...(ctx.deps.configured ? { configured: ctx.deps.configured } : {}) }
  );
  return { output: { postTaskId: postTask.id, review } };
}

// ---------------------------------------------------------------- a execução

/** Roda, na ordem do plano, as tarefas pendentes do pedido. Com `retryFailed`, as que falharam voltam antes para a fila. */
export async function executeRequest(deps: ExecutorDeps, requestId: string, options: { retryFailed?: boolean } = {}): Promise<ExecuteResult> {
  const { repo, workspaceId } = deps;
  const now = deps.now ?? (() => new Date());
  const request = await repo.findRequest(workspaceId, requestId);
  if (!request) throw new ApiError('Pedido não encontrado.', 404);
  if (request.estado === 'cancelado') throw new ApiError('Este pedido foi cancelado.', 409);

  if (options.retryFailed) await repo.requeueFailed(workspaceId, requestId);
  const brand = await repo.loadBrand(workspaceId);
  const ctx: Context = { deps, brand, tasks: sortTasks(await repo.listTasks(workspaceId, requestId)) };
  const result: ExecuteResult = { executadas: 0, falhas: 0, interrompida: null };

  for (const task of [...ctx.tasks]) {
    const runnable = task.estado === 'pendente' || (task.estado === 'em_andamento' && now().getTime() - task.updatedAt.getTime() > STALE_MS);
    if (!runnable) continue;
    // A revisão espera o post: se ele ainda está na fila ou nas mãos de outra execução, ela fica para a próxima
    if (task.kind === 'revisao') {
      const post = ctx.tasks.find((t) => t.id === readReviewInput(task.input).postTaskId);
      if (post && (post.estado === 'pendente' || post.estado === 'em_andamento')) continue;
    }

    // O dono pode cancelar no meio da execução: o que não começou não começa
    const current = await repo.findRequest(workspaceId, requestId);
    if (!current || current.estado === 'cancelado') {
      result.interrompida = 'O pedido foi cancelado.';
      break;
    }
    if (!(await repo.claimTask(workspaceId, task.id, new Date(now().getTime() - STALE_MS)))) continue; // outra execução pegou
    setLocal(ctx, task.id, { estado: 'em_andamento' });
    await repo.setRequestState(workspaceId, requestId, deriveRequestState(ctx.tasks, current.estado));

    let patch: { estado: TaskState; output?: unknown; nota?: string | null };
    let stop = false;
    try {
      const done = task.kind === 'post' ? await runPost(ctx, task) : task.kind === 'revisao' ? await runReview(ctx, task) : null;
      if (!done) throw new TaskError('Este tipo de tarefa ainda não é executado por aqui.');
      const level = await repo.autonomyOf(workspaceId, task.agent);
      patch = { estado: needsApproval(level, task.kind as 'post' | 'revisao') ? 'aguardando_aprovacao' : 'aprovada', output: done.output, nota: null };
    } catch (error) {
      patch = { estado: 'falhou', nota: failureNote(error, 'Não foi possível concluir esta tarefa.') };
      // O teto diário de gasto vale para todas as próximas chamadas: não adianta tentar o resto
      stop = error instanceof TaskError && error.stopAll;
    }
    await repo.finishTask(workspaceId, task.id, patch);
    setLocal(ctx, task.id, { estado: patch.estado, output: patch.output ?? null, nota: patch.nota ?? null });
    result.executadas += 1;
    if (patch.estado === 'falhou') result.falhas += 1;
    await repo.setRequestState(workspaceId, requestId, deriveRequestState(ctx.tasks, current.estado));
    if (stop) {
      result.interrompida = patch.nota ?? 'A execução parou.';
      break;
    }
  }
  const after = await repo.findRequest(workspaceId, requestId);
  if (after) await repo.setRequestState(workspaceId, requestId, deriveRequestState(ctx.tasks, after.estado));
  return result;
}

function setLocal(ctx: Context, id: string, patch: Partial<Pick<TaskRow, 'estado' | 'output' | 'nota'>>): void {
  ctx.tasks = ctx.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t));
}
