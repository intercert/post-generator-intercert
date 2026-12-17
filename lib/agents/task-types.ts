// Contrato das tarefas dos agentes e dos pedidos. Os estados espelham os enums do Prisma (`TarefaEstado`, `PedidoEstado`,
// `AutonomiaNivel`); telas e testes importam daqui e não do cliente do Prisma. Nenhum agente publica (AD-8): uma tarefa
// termina em `aguardando_aprovacao` e só o dono muda isso.
import type { AgentId } from '@/lib/agents/roster';

export const TASK_STATES = ['pendente', 'em_andamento', 'aguardando_aprovacao', 'aprovada', 'recusada', 'falhou'] as const;
export type TaskState = (typeof TASK_STATES)[number];

export const REQUEST_STATES = ['rascunho', 'planejado', 'em_andamento', 'concluido', 'cancelado'] as const;
export type RequestState = (typeof REQUEST_STATES)[number];

export const AUTONOMY_LEVELS = ['sempre_pedir', 'pedir_so_o_importante'] as const;
export type AutonomyLevel = (typeof AUTONOMY_LEVELS)[number];

/** O que a tarefa produz. Tipo novo entra aqui. */
export const TASK_KINDS = ['pauta', 'post', 'revisao', 'plano', 'arte', 'publicacao', 'analise', 'funil'] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export const TASK_STATE_LABEL: Record<TaskState, string> = {
  pendente: 'Na fila',
  em_andamento: 'Em andamento',
  aguardando_aprovacao: 'Aguardando você',
  aprovada: 'Aprovada',
  recusada: 'Recusada',
  falhou: 'Falhou'
};

export const REQUEST_STATE_LABEL: Record<RequestState, string> = {
  rascunho: 'Rascunho',
  planejado: 'Planejado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  cancelado: 'Cancelado'
};

export const AUTONOMY_LABEL: Record<AutonomyLevel, string> = {
  sempre_pedir: 'Sempre me pergunte',
  pedir_so_o_importante: 'Só me pergunte o importante'
};

/** O briefing guardado em `AgentRequest.briefing`. Campos opcionais: o dono preenche o que sabe. */
export interface Briefing {
  objetivo: string;
  tema?: string;
  formato?: 'feed' | 'carrossel' | 'reel' | 'story';
  publico?: string;
  prazo?: string;
  observacoes?: string;
}

/** O que a API devolve de uma tarefa (sem segredos). */
export interface TaskView {
  id: string;
  requestId: string | null;
  agent: AgentId;
  kind: TaskKind;
  titulo: string;
  estado: TaskState;
  output: unknown;
  nota: string | null;
  createdAt: string;
  decididaEm: string | null;
}

export function isTaskState(v: unknown): v is TaskState {
  return typeof v === 'string' && (TASK_STATES as readonly string[]).includes(v);
}
