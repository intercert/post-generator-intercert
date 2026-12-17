// O estado de um pedido e o resumo de andamento, tudo derivado das tarefas (puro: serve ao servidor e à tela).
// O pedido não guarda "o que aconteceu": ele só reflete as tarefas, com uma exceção, o cancelamento (decisão do dono).
import type { AgentId } from '@/lib/agents/roster';
import { agentInfo, isAgentId } from '@/lib/agents/roster';
import type { AgentProgress, RequestSummary, RequestView } from '@/lib/agents/order-types';
import { TASK_STATES, type Briefing, type RequestState, type TaskState } from '@/lib/agents/task-types';

interface HasState {
  estado: TaskState;
}

/**
 * O estado do pedido a partir das tarefas.
 * - cancelado fica cancelado (só o dono cancela);
 * - sem tarefas continua como estava (rascunho);
 * - todas na fila: planejado; alguma em andamento, ou umas prontas e outras na fila: em andamento;
 * - nada mais na fila nem em andamento: concluído (os agentes terminaram; a decisão do dono é outra coisa).
 */
export function deriveRequestState(tasks: readonly HasState[], current: RequestState): RequestState {
  if (current === 'cancelado') return 'cancelado';
  if (tasks.length === 0) return current;
  const fila = tasks.filter((t) => t.estado === 'pendente').length;
  if (tasks.some((t) => t.estado === 'em_andamento')) return 'em_andamento';
  if (fila === tasks.length) return 'planejado';
  if (fila > 0) return 'em_andamento';
  return 'concluido';
}

const DELIVERED: readonly TaskState[] = ['aguardando_aprovacao', 'aprovada'];

interface HasAgent extends HasState {
  agent: string;
}

/** Quantas tarefas há em cada estado e como anda cada agente. */
export function summarizeTasks(tasks: readonly HasAgent[]): RequestSummary {
  const porEstado = Object.fromEntries(TASK_STATES.map((s) => [s, 0])) as Record<TaskState, number>;
  const agents = new Map<AgentId, AgentProgress>();
  for (const t of tasks) {
    porEstado[t.estado] += 1;
    if (!isAgentId(t.agent)) continue;
    let p = agents.get(t.agent);
    if (!p) {
      p = { agent: t.agent, nome: agentInfo(t.agent).nome, total: 0, entregues: 0, naFila: 0, emAndamento: 0, falhas: 0 };
      agents.set(t.agent, p);
    }
    p.total += 1;
    if (DELIVERED.includes(t.estado)) p.entregues += 1;
    else if (t.estado === 'pendente') p.naFila += 1;
    else if (t.estado === 'em_andamento') p.emAndamento += 1;
    else if (t.estado === 'falhou') p.falhas += 1;
  }
  const porAgente = [...agents.values()];
  return {
    total: tasks.length,
    porEstado,
    porAgente,
    trabalhando: porAgente.filter((p) => p.emAndamento > 0).map((p) => p.agent),
    aguardandoVoce: porEstado.aguardando_aprovacao
  };
}

const WORKING_VERB: Partial<Record<AgentId, string>> = {
  redator: 'está escrevendo o post',
  'revisor-de-marca': 'está conferindo o texto com a marca',
  estrategista: 'está montando o plano'
};

/** Uma frase do que acontece agora, para a tela mostrar enquanto a IA trabalha. */
export function progressLine(tasks: readonly (HasAgent & { titulo: string })[]): string {
  const running = tasks.find((t) => t.estado === 'em_andamento');
  if (running && isAgentId(running.agent)) {
    const info = agentInfo(running.agent);
    return `${info.nome} ${WORKING_VERB[running.agent] ?? 'está trabalhando'}.`;
  }
  const next = tasks.find((t) => t.estado === 'pendente');
  if (next && isAgentId(next.agent)) return `Na fila: ${agentInfo(next.agent).nome}.`;
  return tasks.length === 0 ? 'Planejando o pedido…' : 'Tudo entregue.';
}

/** Lê o briefing guardado no banco sem confiar nele: o que não for texto vira vazio. */
export function asBriefing(value: unknown): Briefing {
  const r = typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v : undefined);
  const formato = r.formato === 'feed' || r.formato === 'carrossel' || r.formato === 'reel' || r.formato === 'story' ? r.formato : undefined;
  return {
    objetivo: typeof r.objetivo === 'string' ? r.objetivo : '',
    ...(text(r.tema) ? { tema: text(r.tema) } : {}),
    ...(formato ? { formato } : {}),
    ...(text(r.publico) ? { publico: text(r.publico) } : {}),
    ...(text(r.prazo) ? { prazo: text(r.prazo) } : {}),
    ...(text(r.observacoes) ? { observacoes: text(r.observacoes) } : {})
  };
}

export interface RequestRowLike {
  id: string;
  titulo: string;
  briefing: unknown;
  estado: RequestState;
  createdAt: Date;
}

export function toRequestView(row: RequestRowLike, tasks: readonly HasAgent[]): RequestView {
  return {
    id: row.id,
    titulo: row.titulo,
    briefing: asBriefing(row.briefing),
    estado: row.estado,
    createdAt: row.createdAt.toISOString(),
    resumo: summarizeTasks(tasks)
  };
}
