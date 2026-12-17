// A caixa de Aprovações sobre o Prisma (servidor): lê o que espera o dono, grava a decisão das tarefas e a autonomia por
// agente. As regras (o que vira item, como decidir) ficam em `inbox.ts`, `decide.ts` e `autonomy-settings.ts`, que não
// conhecem o banco. Tudo filtrado por `workspaceId`.
import { getPrisma } from '@/lib/prisma';
import type { SettingRepo, SettingRow } from '@/lib/agents/autonomy-settings';
import type { TaskRepo } from '@/lib/agents/decide';
import { buildInbox, type InboxItem, type TaskRow } from '@/lib/agents/inbox';
import { lazyFunnelRepo } from '@/lib/agents/funnel-server';
import { prismaPublicationScheduler } from '@/lib/agents/publication-plan-repo';
import { prismaSuggestionRepo } from '@/lib/agents/suggestion-repo';
import type { SuggestionRow } from '@/lib/agents/suggestions';
import type { AutonomyLevel } from '@/lib/agents/task-types';

/** O máximo de linhas por origem que a caixa lê; mais que isso é um acúmulo que o dono precisa esvaziar primeiro. */
const INBOX_LIMIT = 200;

const taskSelect = { id: true, workspaceId: true, requestId: true, agent: true, kind: true, titulo: true, output: true, estado: true, nota: true, decididaEm: true, createdAt: true } as const;

/** Tudo o que espera o dono: tarefas aguardando e sugestões do Estrategista ainda sem decisão. */
export async function loadInbox(workspaceId: string): Promise<InboxItem[]> {
  const prisma = getPrisma();
  const [tasks, suggestions] = await Promise.all([
    prisma.agentTask.findMany({ where: { workspaceId, estado: 'aguardando_aprovacao' }, select: taskSelect, orderBy: { createdAt: 'desc' }, take: INBOX_LIMIT }),
    prisma.agentSuggestion.findMany({ where: { workspaceId, status: 'sugerida' }, orderBy: { createdAt: 'desc' }, take: INBOX_LIMIT })
  ]);
  return buildInbox(tasks as TaskRow[], suggestions as SuggestionRow[]);
}

export function prismaTaskRepo(): TaskRepo {
  const prisma = getPrisma();
  return {
    async find(workspaceId, id) {
      return (await prisma.agentTask.findFirst({ where: { id, workspaceId }, select: taskSelect })) as TaskRow | null;
    },
    async decide(workspaceId, id, data) {
      // O estado entra no filtro: duas decisões ao mesmo tempo, só a primeira grava
      const { count } = await prisma.agentTask.updateMany({
        where: { id, workspaceId, estado: 'aguardando_aprovacao' },
        data: { estado: data.estado, nota: data.nota, decididaEm: data.decididaEm, ...(data.output !== undefined ? { output: data.output as object } : {}) }
      });
      if (count === 0) return null;
      return (await prisma.agentTask.findFirst({ where: { id, workspaceId }, select: taskSelect })) as TaskRow | null;
    }
  };
}

export function prismaSettingRepo(): SettingRepo {
  const prisma = getPrisma();
  return {
    async list(workspaceId) {
      return (await prisma.agentSetting.findMany({ where: { workspaceId }, select: { agent: true, autonomia: true, ativo: true } })) as SettingRow[];
    },
    async upsert(workspaceId, agent, data) {
      const values: { autonomia?: AutonomyLevel; ativo?: boolean } = {
        ...(data.autonomia !== undefined ? { autonomia: data.autonomia } : {}),
        ...(data.ativo !== undefined ? { ativo: data.ativo } : {})
      };
      return (await prisma.agentSetting.upsert({
        where: { workspaceId_agent: { workspaceId, agent } },
        update: values,
        create: { workspaceId, agent, ...values },
        select: { agent: true, autonomia: true, ativo: true }
      })) as SettingRow;
    }
  };
}

export function decideDeps() {
  return { tasks: prismaTaskRepo(), suggestions: prismaSuggestionRepo(), publicacao: prismaPublicationScheduler(), funnels: lazyFunnelRepo() };
}
