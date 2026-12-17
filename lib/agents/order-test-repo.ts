// Repositório de pedidos em memória, só para os testes (sem banco). Imita as regras do repositório do Prisma:
// tudo por empresa, `claimTask` atômico, pedido cancelado fica cancelado.
import type { Brand } from '@/lib/brand';
import { requestTitle } from '@/lib/agents/coordinator';
import { sortTasks, type RequestRow, type TaskRow } from '@/lib/agents/executor';
import type { OrderRepo } from '@/lib/agents/order-repo';
import { toTaskView } from '@/lib/agents/order-repo';
import type { PlannedTask, ReviewTaskInput } from '@/lib/agents/order-types';
import { toRequestView } from '@/lib/agents/request-view';
import type { AutonomyLevel, Briefing } from '@/lib/agents/task-types';

export interface MemoryRepo extends OrderRepo {
  requests: RequestRow[];
  tasks: TaskRow[];
  autonomy: Record<string, AutonomyLevel>;
  brand: Brand | null;
  clock: { now: Date };
}

export function memoryRepo(): MemoryRepo {
  let seq = 0;
  const nextId = (p: string) => `${p}-${++seq}`;
  const repo: MemoryRepo = {
    requests: [],
    tasks: [],
    autonomy: {},
    brand: null,
    clock: { now: new Date('2026-12-17T12:00:00Z') },

    async findRequest(ws, id) {
      return repo.requests.find((r) => r.id === id && r.workspaceId === ws) ?? null;
    },
    async listTasks(ws, requestId) {
      return repo.tasks.filter((t) => t.workspaceId === ws && t.requestId === requestId).map((t) => ({ ...t }));
    },
    async claimTask(ws, taskId, staleBefore) {
      const t = repo.tasks.find((x) => x.id === taskId && x.workspaceId === ws);
      if (!t) return false;
      if (t.estado === 'pendente' || (t.estado === 'em_andamento' && t.updatedAt < staleBefore)) {
        t.estado = 'em_andamento';
        t.nota = null;
        t.updatedAt = repo.clock.now;
        return true;
      }
      return false;
    },
    async finishTask(ws, taskId, patch) {
      const t = repo.tasks.find((x) => x.id === taskId && x.workspaceId === ws && x.estado === 'em_andamento');
      if (!t) return;
      t.estado = patch.estado;
      t.nota = patch.nota ?? null;
      if (patch.output !== undefined) t.output = patch.output;
      t.updatedAt = repo.clock.now;
    },
    async setRequestState(ws, id, estado) {
      const r = repo.requests.find((x) => x.id === id && x.workspaceId === ws);
      if (r && r.estado !== 'cancelado') r.estado = estado;
    },
    async requeueFailed(ws, requestId) {
      const failed = repo.tasks.filter((t) => t.workspaceId === ws && t.requestId === requestId && t.estado === 'falhou');
      for (const t of failed) {
        t.estado = 'pendente';
        t.nota = null;
      }
      return failed.length;
    },
    async autonomyOf(_ws, agent) {
      return repo.autonomy[agent] ?? 'sempre_pedir';
    },
    async loadBrand() {
      return repo.brand;
    },

    async createRequest(ws, briefing: Briefing, planned: readonly PlannedTask[]) {
      const id = nextId('pedido');
      repo.requests.push({ id, workspaceId: ws, titulo: requestTitle(briefing), briefing, estado: 'planejado', createdAt: repo.clock.now });
      const ids: string[] = [];
      for (const p of planned) {
        const input: Record<string, unknown> = { ...p.input };
        const ref = (p.input as ReviewTaskInput).postRef;
        if (p.kind === 'revisao' && typeof ref === 'number') {
          delete input.postRef;
          input.postTaskId = ids[ref];
        }
        const taskId = nextId('tarefa');
        ids.push(taskId);
        repo.tasks.push({ id: taskId, workspaceId: ws, requestId: id, agent: p.agent, kind: p.kind, titulo: p.titulo, input, output: null, estado: 'pendente', nota: null, createdAt: repo.clock.now, updatedAt: repo.clock.now, decididaEm: null });
      }
      return id;
    },
    async listRequests(ws) {
      return repo.requests.filter((r) => r.workspaceId === ws).map((r) => toRequestView(r, repo.tasks.filter((t) => t.requestId === r.id)));
    },
    async detail(ws, id) {
      const r = repo.requests.find((x) => x.id === id && x.workspaceId === ws);
      if (!r) return null;
      const tasks = sortTasks(repo.tasks.filter((t) => t.requestId === id && t.workspaceId === ws));
      return { ...toRequestView(r, tasks), tarefas: tasks.map(toTaskView) };
    },
    async cancel(ws, id, now) {
      const r = repo.requests.find((x) => x.id === id && x.workspaceId === ws);
      if (!r) return 'nao-encontrado';
      if (r.estado === 'cancelado') return 'ja-cancelado';
      if (r.estado === 'concluido') return 'concluido';
      for (const t of repo.tasks.filter((x) => x.requestId === id && x.workspaceId === ws && x.estado === 'pendente')) {
        t.estado = 'recusada';
        t.nota = 'Pedido cancelado pelo dono antes de começar.';
        t.decididaEm = now;
      }
      r.estado = 'cancelado';
      return 'cancelado';
    }
  };
  return repo;
}
