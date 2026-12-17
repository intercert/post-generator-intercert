// O repositório dos pedidos sobre o Prisma (servidor). As regras (plano, execução, estado) ficam em `coordinator.ts`,
// `executor.ts` e `request-view.ts`, que não conhecem o banco; aqui só entram as consultas. TODA consulta filtra por
// `workspaceId` (INV-3). Nada daqui cria Post, publica ou agenda.
import { Prisma } from '@/generated/prisma/client';
import { brandFromRow } from '@/lib/db-mappers';
import { getPrisma } from '@/lib/prisma';
import { parseAutonomy } from '@/lib/agents/autonomy';
import { requestTitle } from '@/lib/agents/coordinator';
import { sortTasks, type ExecutorRepo, type RequestRow, type TaskRow } from '@/lib/agents/executor';
import type { PlannedTask, RequestDetail, RequestView, ReviewTaskInput } from '@/lib/agents/order-types';
import { toRequestView } from '@/lib/agents/request-view';
import type { Briefing, RequestState, TaskState, TaskView } from '@/lib/agents/task-types';
import { isTaskState } from '@/lib/agents/task-types';
import { isAgentId, type AgentId } from '@/lib/agents/roster';

const asJson = (value: unknown) => value as Prisma.InputJsonValue;

type DbTask = Awaited<ReturnType<ReturnType<typeof getPrisma>['agentTask']['findFirstOrThrow']>>;

function taskRow(row: DbTask): TaskRow {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    requestId: row.requestId,
    agent: row.agent,
    kind: row.kind,
    titulo: row.titulo,
    input: row.input,
    output: row.output,
    estado: row.estado as TaskState,
    nota: row.nota,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    decididaEm: row.decididaEm
  };
}

/** A tarefa como a API a devolve: só dados do pedido e do rascunho, nunca chave. */
export function toTaskView(row: TaskRow): TaskView {
  return {
    id: row.id,
    requestId: row.requestId,
    agent: (isAgentId(row.agent) ? row.agent : 'redator') as AgentId,
    kind: row.kind as TaskView['kind'],
    titulo: row.titulo,
    estado: isTaskState(row.estado) ? row.estado : 'falhou',
    output: row.output ?? null,
    nota: row.nota,
    createdAt: row.createdAt.toISOString(),
    decididaEm: row.decididaEm ? row.decididaEm.toISOString() : null
  };
}

export interface OrderRepo extends ExecutorRepo {
  /** Grava o pedido e as tarefas do plano de uma vez; cada revisão passa a apontar para o id do seu post. */
  createRequest(workspaceId: string, briefing: Briefing, tasks: readonly PlannedTask[]): Promise<string>;
  listRequests(workspaceId: string): Promise<RequestView[]>;
  detail(workspaceId: string, id: string): Promise<RequestDetail | null>;
  /** Cancela: o que ainda está na fila é recusado; o que já foi entregue continua esperando o dono. */
  cancel(workspaceId: string, id: string, now: Date): Promise<'cancelado' | 'ja-cancelado' | 'concluido' | 'nao-encontrado'>;
}

export const LIST_LIMIT = 50;

export function prismaOrderRepo(): OrderRepo {
  const prisma = getPrisma();
  return {
    async findRequest(workspaceId, id): Promise<RequestRow | null> {
      const row = await prisma.agentRequest.findFirst({ where: { id, workspaceId } });
      return row ? { id: row.id, workspaceId: row.workspaceId, titulo: row.titulo, briefing: row.briefing, estado: row.estado as RequestState, createdAt: row.createdAt } : null;
    },
    async listTasks(workspaceId, requestId) {
      return (await prisma.agentTask.findMany({ where: { workspaceId, requestId }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] })).map(taskRow);
    },
    async claimTask(workspaceId, taskId, staleBefore) {
      const { count } = await prisma.agentTask.updateMany({
        where: { id: taskId, workspaceId, OR: [{ estado: 'pendente' }, { estado: 'em_andamento', updatedAt: { lt: staleBefore } }] },
        data: { estado: 'em_andamento', nota: null }
      });
      return count === 1;
    },
    async finishTask(workspaceId, taskId, patch) {
      await prisma.agentTask.updateMany({
        where: { id: taskId, workspaceId, estado: 'em_andamento' },
        data: { estado: patch.estado, nota: patch.nota ?? null, ...(patch.output !== undefined ? { output: asJson(patch.output) } : {}) }
      });
    },
    async setRequestState(workspaceId, id, estado) {
      // Um pedido cancelado continua cancelado, aconteça o que acontecer com as tarefas
      await prisma.agentRequest.updateMany({ where: { id, workspaceId, estado: { not: 'cancelado' } }, data: { estado } });
    },
    async requeueFailed(workspaceId, requestId) {
      const { count } = await prisma.agentTask.updateMany({ where: { workspaceId, requestId, estado: 'falhou' }, data: { estado: 'pendente', nota: null } });
      return count;
    },
    async autonomyOf(workspaceId, agent) {
      const row = await prisma.agentSetting.findUnique({ where: { workspaceId_agent: { workspaceId, agent } }, select: { autonomia: true } });
      return parseAutonomy(row?.autonomia);
    },
    async loadBrand(workspaceId) {
      const row = await prisma.brand.findUnique({ where: { workspaceId } });
      return row ? brandFromRow(row) : null;
    },

    async createRequest(workspaceId, briefing, tasks) {
      return prisma.$transaction(async (tx) => {
        const request = await tx.agentRequest.create({ data: { workspaceId, titulo: requestTitle(briefing), briefing: asJson(briefing), estado: 'planejado' }, select: { id: true } });
        const ids: string[] = [];
        for (const task of tasks) {
          const input: Record<string, unknown> = { ...task.input };
          const ref = (task.input as ReviewTaskInput).postRef;
          if (task.kind === 'revisao' && typeof ref === 'number' && ids[ref]) {
            delete input.postRef;
            input.postTaskId = ids[ref];
          }
          const created = await tx.agentTask.create({
            data: { workspaceId, requestId: request.id, agent: task.agent, kind: task.kind, titulo: task.titulo, input: asJson(input), estado: 'pendente' },
            select: { id: true }
          });
          ids.push(created.id);
        }
        return request.id;
      });
    },

    async listRequests(workspaceId) {
      const rows = await prisma.agentRequest.findMany({
        where: { workspaceId },
        orderBy: { createdAt: 'desc' },
        take: LIST_LIMIT,
        include: { tasks: { select: { agent: true, estado: true } } }
      });
      return rows.map((r) =>
        toRequestView(
          { id: r.id, titulo: r.titulo, briefing: r.briefing, estado: r.estado as RequestState, createdAt: r.createdAt },
          r.tasks.map((t) => ({ agent: t.agent, estado: t.estado as TaskState }))
        )
      );
    },

    async detail(workspaceId, id) {
      const row = await prisma.agentRequest.findFirst({ where: { id, workspaceId }, include: { tasks: { where: { workspaceId } } } });
      if (!row) return null;
      const tasks = sortTasks(row.tasks.map(taskRow));
      const view = toRequestView({ id: row.id, titulo: row.titulo, briefing: row.briefing, estado: row.estado as RequestState, createdAt: row.createdAt }, tasks);
      return { ...view, tarefas: tasks.map(toTaskView) };
    },

    async cancel(workspaceId, id, now) {
      return prisma.$transaction(async (tx) => {
        const row = await tx.agentRequest.findFirst({ where: { id, workspaceId }, select: { estado: true } });
        if (!row) return 'nao-encontrado';
        if (row.estado === 'cancelado') return 'ja-cancelado';
        if (row.estado === 'concluido') return 'concluido';
        await tx.agentTask.updateMany({
          where: { workspaceId, requestId: id, estado: 'pendente' },
          data: { estado: 'recusada', nota: 'Pedido cancelado pelo dono antes de começar.', decididaEm: now }
        });
        await tx.agentRequest.update({ where: { id }, data: { estado: 'cancelado' } });
        return 'cancelado';
      });
    }
  };
}
