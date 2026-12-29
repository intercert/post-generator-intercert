// O Gerente de publicação sobre o Prisma e sobre o fluxo existente de `lib/publishing/` (servidor). As regras ficam em
// `publication-manager.ts` e `decide.ts`, que não conhecem o banco. Tudo filtrado por `workspaceId`.
import { buildActivity } from '@/lib/activity-view';
import type { PublicationScheduler } from '@/lib/agents/decide';
import { PUBLICATION_AGENT, PUBLICATION_KIND, type PlanRepo, type PlanTaskRepo } from '@/lib/agents/publication-manager';
import { saoPauloDay } from '@/lib/agents/publication-plan';
import { getPrisma } from '@/lib/prisma';
import { prismaAccountRepo } from '@/lib/publishing/account-repo';
import { listMedia } from '@/lib/publishing/media-insights';
import { prismaMediaRepo } from '@/lib/publishing/media-repo';
import { prismaPublicationRepo } from '@/lib/publishing/publication-repo';
import { cancelSchedule, schedulePost } from '@/lib/publishing/schedule';

/** O máximo de planos esperando que se leem para achar o de um post. */
const WAITING_LIMIT = 200;

/** O post, a conta, as publicações e a atividade da conta. Lê só o necessário: a imagem não sai do banco. */
export function prismaPlanRepo(): PlanRepo {
  const prisma = getPrisma();
  const publications = prismaPublicationRepo();
  const accounts = prismaAccountRepo();
  return {
    async postInfo(workspaceId, date, slot) {
      // LENGTH(image): saber se há imagem sem trazer os megabytes dela
      const rows = await prisma.$queryRaw<Array<{ formatId: string; imageProvider: string; imageBytes: bigint | number | null }>>`
        SELECT formatId, imageProvider, LENGTH(image) AS imageBytes FROM Post WHERE workspaceId = ${workspaceId} AND date = ${date} AND slot = ${slot} LIMIT 1`;
      const row = rows[0];
      return row ? { formatId: row.formatId, imageProvider: row.imageProvider, hasImage: Number(row.imageBytes ?? 0) > 0 } : null;
    },
    blocking: (workspaceId, date, slot) => publications.blocking(workspaceId, date, slot),
    account: (workspaceId) => accounts.find(workspaceId),
    async activity(workspaceId) {
      const media = await listMedia(prismaMediaRepo(), workspaceId);
      return buildActivity(media, '30d', saoPauloDay(new Date())).horarios;
    }
  };
}

export function prismaPlanTaskRepo(): PlanTaskRepo {
  const prisma = getPrisma();
  return {
    async waiting(workspaceId) {
      return prisma.agentTask.findMany({
        where: { workspaceId, agent: PUBLICATION_AGENT, kind: PUBLICATION_KIND, estado: 'aguardando_aprovacao' },
        select: { id: true, output: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: WAITING_LIMIT
      });
    },
    async create(workspaceId, data) {
      // Sempre `aguardando_aprovacao`: `needsApproval` pede o dono para `publicacao` em qualquer nível de autonomia
      return prisma.agentTask.create({
        data: { workspaceId, agent: PUBLICATION_AGENT, kind: PUBLICATION_KIND, titulo: data.titulo, input: data.input, output: data.output as object, estado: 'aguardando_aprovacao' },
        select: { id: true, createdAt: true }
      });
    }
  };
}

/** O agendador que a decisão chama quando o dono aprova um plano: o fluxo existente, com as mesmas travas. */
export function prismaPublicationScheduler(): PublicationScheduler {
  return {
    async agendar(workspaceId, { date, slot, quando, story }) {
      // Carrega o conversor de JPEG só aqui: aprovar outros tipos de tarefa não precisa dele
      const { pngToJpeg } = await import('@/lib/publishing/jpeg');
      const view = await schedulePost({
        repo: prismaPublicationRepo(),
        accounts: prismaAccountRepo(),
        workspaceId,
        date,
        slot,
        agendarPara: quando,
        story,
        env: process.env,
        toJpeg: pngToJpeg
      });
      return { id: view.id, agendadaPara: view.agendadaPara };
    },
    async desfazer(workspaceId, publicationId) {
      await cancelSchedule(prismaPublicationRepo(), workspaceId, publicationId);
    }
  };
}
