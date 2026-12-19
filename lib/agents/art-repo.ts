// O repositório da arte sobre o Prisma (servidor). As regras ficam em `art-director.ts`; aqui só entram as consultas. TODA
// consulta filtra por `workspaceId` (INV-3). O `Post` e o item do calendário são gravados na mesma transação, com a mesma
// regra de `PUT /api/posts/[date]` (unicidade por empresa, dia e posição). Nada daqui publica ou agenda.
import { Prisma } from '@/generated/prisma/client';
import { ApiError } from '@/lib/api-error';
import { brandFromRow, entryToData } from '@/lib/db-mappers';
import { parseSlot } from '@/lib/calendar';
import { getPrisma } from '@/lib/prisma';
import { ART_AGENT, type ArtRepo } from '@/lib/agents/art-director';
import { readArtInput } from '@/lib/agents/art-types';
import type { RequestRow, TaskRow } from '@/lib/agents/executor';
import type { RequestState, TaskState } from '@/lib/agents/task-types';

const asJson = (value: unknown) => value as Prisma.InputJsonValue;
const isUniqueViolation = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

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

export function prismaArtRepo(): ArtRepo {
  const prisma = getPrisma();

  /** As tarefas `arte` do pedido (poucas); a do post certo sai do `input`, do mais antigo para o mais novo. */
  const toSlide = (row: { taskId: string; ordem: number; image: Uint8Array; imageType: string; imageProvider: string; aviso: string }) => ({
    taskId: row.taskId,
    ordem: row.ordem,
    image: new Uint8Array(row.image),
    imageType: row.imageType,
    imageProvider: row.imageProvider,
    aviso: row.aviso
  });

  async function artTasksOf(workspaceId: string, postTaskId: string, requestId: string | null): Promise<TaskRow[]> {
    const rows = await prisma.agentTask.findMany({ where: { workspaceId, kind: 'arte', agent: ART_AGENT, requestId }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
    return rows.map(taskRow).filter((t) => readArtInput(t.input).postTaskId === postTaskId);
  }

  return {
    async findTask(workspaceId, id) {
      const row = await prisma.agentTask.findFirst({ where: { id, workspaceId } });
      return row ? taskRow(row) : null;
    },
    async findRequest(workspaceId, id): Promise<RequestRow | null> {
      const row = await prisma.agentRequest.findFirst({ where: { id, workspaceId } });
      return row ? { id: row.id, workspaceId: row.workspaceId, titulo: row.titulo, briefing: row.briefing, estado: row.estado as RequestState, createdAt: row.createdAt } : null;
    },
    async findArtTask(workspaceId, postTaskId) {
      const post = await prisma.agentTask.findFirst({ where: { id: postTaskId, workspaceId }, select: { requestId: true } });
      if (!post) return null;
      return (await artTasksOf(workspaceId, postTaskId, post.requestId))[0] ?? null;
    },
    async loadBrand(workspaceId) {
      const row = await prisma.brand.findUnique({ where: { workspaceId } });
      return row ? brandFromRow(row) : null;
    },
    async takenKeys(workspaceId, from, to) {
      const range = { gte: from, lte: to };
      const [posts, entries] = await Promise.all([
        prisma.post.findMany({ where: { workspaceId, date: range }, select: { date: true, slot: true } }),
        prisma.calendarEntry.findMany({ where: { workspaceId, date: range }, select: { date: true, slot: true } })
      ]);
      return [...posts, ...entries].flatMap((r) => (parseSlot(r.slot) ? [`${r.date}:${r.slot}`] : []));
    },

    async claimArt(workspaceId, { postTaskId, requestId, titulo, existing, staleBefore }) {
      if (existing) {
        // Retoma a que falhou, ficou na fila ou parou há muito tempo; só uma execução consegue
        const { count } = await prisma.agentTask.updateMany({
          where: { id: existing.id, workspaceId, OR: [{ estado: 'falhou' }, { estado: 'pendente' }, { estado: 'em_andamento', updatedAt: { lt: staleBefore } }] },
          data: { estado: 'em_andamento', nota: null, output: Prisma.DbNull, titulo }
        });
        return count === 1 ? existing.id : null;
      }
      const created = await prisma.agentTask.create({
        data: { workspaceId, requestId, agent: ART_AGENT, kind: 'arte', titulo, input: asJson({ postTaskId }), estado: 'em_andamento' },
        select: { id: true }
      });
      // Sem restrição única no banco: se duas execuções criaram ao mesmo tempo, vale a mais antiga e a outra sai
      const all = await artTasksOf(workspaceId, postTaskId, requestId);
      if (all[0] && all[0].id !== created.id) {
        await prisma.agentTask.deleteMany({ where: { id: created.id, workspaceId } });
        return null;
      }
      return created.id;
    },

    async savePost(workspaceId, post) {
      const { entry, ...data } = post;
      try {
        return await prisma.$transaction(async (tx) => {
          const taken = await Promise.all([
            tx.post.findUnique({ where: { workspaceId_date_slot: { workspaceId, date: post.date, slot: post.slot } }, select: { id: true } }),
            tx.calendarEntry.findUnique({ where: { workspaceId_date_slot: { workspaceId, date: post.date, slot: post.slot } }, select: { id: true } })
          ]);
          if (taken[0] || taken[1]) throw new ApiError('Esse dia já tem um post nessa posição.', 409);
          const created = await tx.post.create({ data: { workspaceId, ...data, image: data.image as Uint8Array<ArrayBuffer> }, select: { id: true } });
          const item = entryToData({ date: post.date, slot: post.slot, ocasioes: [], objetivo: entry.objetivo, detalhes: entry.detalhes, status: 'gerado' });
          await tx.calendarEntry.create({ data: { workspaceId, ...item } });
          return { postId: created.id };
        });
      } catch (error) {
        if (isUniqueViolation(error)) throw new ApiError('Esse dia já tem um post nessa posição.', 409);
        throw error;
      }
    },

    async readySlides(workspaceId, taskId) {
      const rows = await prisma.carouselSlide.findMany({ where: { workspaceId, taskId }, select: { ordem: true } });
      return rows.map((r) => r.ordem);
    },

    async saveSlide(workspaceId, slide) {
      const data = { ...slide, workspaceId, image: slide.image as Uint8Array<ArrayBuffer> };
      await prisma.carouselSlide.upsert({ where: { taskId_ordem: { taskId: slide.taskId, ordem: slide.ordem } }, create: data, update: data });
    },

    async findSlide(workspaceId, taskId, ordem) {
      const row = await prisma.carouselSlide.findFirst({ where: { workspaceId, taskId, ordem } });
      return row ? toSlide(row) : null;
    },

    async listArtTasks(workspaceId, requestId) {
      const rows = await prisma.agentTask.findMany({ where: { workspaceId, requestId, kind: 'arte', agent: ART_AGENT }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] });
      return rows.map(taskRow);
    },

    async finishArt(workspaceId, id, patch) {
      await prisma.agentTask.updateMany({
        where: { id, workspaceId, estado: 'em_andamento' },
        data: { estado: patch.estado, nota: patch.nota ?? null, ...(patch.output === undefined ? {} : { output: patch.output === null ? Prisma.DbNull : asJson(patch.output) }) }
      });
    }
  };
}
