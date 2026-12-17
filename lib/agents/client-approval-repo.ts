// A aprovação do cliente sobre o Prisma (servidor). As regras ficam em `client-approval.ts`, que não conhece o banco. TODA
// consulta do dono filtra por `workspaceId`; as do cliente começam pelo hash do código (único) e daí tiram a empresa.
// Nunca seleciona nem devolve o código: ele não existe aqui, só o hash.
import { getPrisma } from '@/lib/prisma';
import { readArtOutput } from '@/lib/agents/art-types';
import { readPostDraft } from '@/lib/agents/order-output';
import type { ApprovalDeps, ApprovalRepo, ApprovalRow, ApprovalState, ApprovalTarget, ClientView, ContentSource } from '@/lib/agents/client-approval';

type DbRow = Awaited<ReturnType<ReturnType<typeof getPrisma>['clientApproval']['findFirstOrThrow']>>;

const toRow = (r: DbRow): ApprovalRow => ({
  id: r.id,
  workspaceId: r.workspaceId,
  taskId: r.taskId,
  date: r.date,
  slot: r.slot,
  tokenHash: r.tokenHash,
  estado: r.estado as ApprovalState,
  nomeCliente: r.nomeCliente,
  comentario: r.comentario,
  expiraEm: r.expiraEm,
  respondidoEm: r.respondidoEm,
  createdAt: r.createdAt
});

const whereTarget = (target: ApprovalTarget) => (target.taskId !== undefined ? { taskId: target.taskId } : { taskId: null, date: target.date, slot: target.slot });

/** Quantos links por item a listagem lê (o mais novo basta; os antigos são histórico). */
const LIST_LIMIT = 20;

export function prismaApprovalRepo(): ApprovalRepo {
  const prisma = getPrisma();
  return {
    async create({ workspaceId, target, tokenHash, expiraEm, now }) {
      const row = await prisma.$transaction(async (tx) => {
        // Um link ativo por item: o anterior deixa de valer
        await tx.clientApproval.updateMany({ where: { workspaceId, ...whereTarget(target), estado: 'aguardando' }, data: { estado: 'cancelado' } });
        return tx.clientApproval.create({
          data: { workspaceId, taskId: target.taskId ?? null, date: target.date ?? null, slot: target.slot ?? null, tokenHash, expiraEm, createdAt: now }
        });
      });
      return toRow(row);
    },
    async findByHash(tokenHash) {
      const row = await prisma.clientApproval.findUnique({ where: { tokenHash } });
      return row ? toRow(row) : null;
    },
    async respond({ id, estado, nomeCliente, comentario, now }) {
      // O estado e a validade entram no filtro: duas respostas ao mesmo tempo, só a primeira grava
      const { count } = await prisma.clientApproval.updateMany({
        where: { id, estado: 'aguardando', expiraEm: { gt: now } },
        data: { estado, nomeCliente, comentario, respondidoEm: now }
      });
      return count === 1;
    },
    async cancel({ workspaceId, target }) {
      const { count } = await prisma.clientApproval.updateMany({ where: { workspaceId, ...whereTarget(target), estado: 'aguardando' }, data: { estado: 'cancelado' } });
      return count;
    },
    async listFor(workspaceId, target) {
      const rows = await prisma.clientApproval.findMany({ where: { workspaceId, ...whereTarget(target) }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: LIST_LIMIT });
      return rows.map(toRow);
    },
    async listForTasks(workspaceId, taskIds) {
      const rows = await prisma.clientApproval.findMany({ where: { workspaceId, taskId: { in: [...taskIds] } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: LIST_LIMIT * Math.max(1, taskIds.length) });
      return rows.map(toRow);
    }
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Fonte do conteúdo: o que o cliente pode ver de uma tarefa `arte`/`post` ou de um post do calendário
// ---------------------------------------------------------------------------------------------------------------------

/** Os campos do `Post` do calendário que o cliente vê. A imagem só sai pela rota da imagem. */
async function dayPost(workspaceId: string, date: string, slot: number) {
  return getPrisma().post.findUnique({ where: { workspaceId_date_slot: { workspaceId, date, slot } }, select: { titulo: true, legenda: true } });
}

/** As hashtags do rascunho `post` de onde a arte saiu (a legenda do `Post` salvo já as traz ao fim, mas o rascunho as separa). */
async function hashtagsOfPostTask(workspaceId: string, postTaskId: string): Promise<string[]> {
  if (!postTaskId) return [];
  const task = await getPrisma().agentTask.findFirst({ where: { id: postTaskId, workspaceId, kind: 'post' }, select: { output: true } });
  return task ? (readPostDraft(task.output)?.hashtags ?? []) : [];
}

async function companyName(workspaceId: string): Promise<string> {
  const row = await getPrisma().workspace.findUnique({ where: { id: workspaceId }, select: { name: true } });
  return row?.name ?? '';
}

/** Onde o item mora no calendário: a tarefa `arte` aponta para um dia e posição; o link de um post do calendário já os traz. */
async function resolveDay(workspaceId: string, target: ApprovalTarget): Promise<{ date: string; slot: number; postTaskId: string } | null> {
  if (target.taskId === undefined) return { date: target.date, slot: target.slot, postTaskId: '' };
  const task = await getPrisma().agentTask.findFirst({ where: { id: target.taskId, workspaceId, kind: 'arte' }, select: { input: true, output: true } });
  const art = task ? readArtOutput(task.output) : null;
  if (!task || !art) return null;
  const input = task.input as { postTaskId?: unknown } | null;
  return { date: art.date, slot: art.slot, postTaskId: typeof input?.postTaskId === 'string' ? input.postTaskId : '' };
}

export function prismaContentSource(): ContentSource {
  return {
    async describe(workspaceId, target): Promise<ClientView | null> {
      const cliente = await companyName(workspaceId);
      if (target.taskId) {
        const task = await getPrisma().agentTask.findFirst({ where: { id: target.taskId, workspaceId, kind: { in: ['arte', 'post'] } }, select: { kind: true, titulo: true, output: true } });
        if (!task) return null;
        if (task.kind === 'post') {
          // Tarefa `post` (só o texto): ainda não há arte
          const draft = readPostDraft(task.output);
          if (!draft) return null;
          return { cliente, titulo: draft.titulo.trim() || task.titulo, legenda: draft.legenda.trim(), hashtags: draft.hashtags, temImagem: false };
        }
      }
      const day = await resolveDay(workspaceId, target);
      if (!day) return null;
      const post = await dayPost(workspaceId, day.date, day.slot);
      if (!post) return null;
      return { cliente, titulo: post.titulo, legenda: post.legenda, hashtags: await hashtagsOfPostTask(workspaceId, day.postTaskId), temImagem: true };
    },
    async image(workspaceId, target) {
      const day = await resolveDay(workspaceId, target);
      if (!day) return null;
      const row = await getPrisma().post.findUnique({ where: { workspaceId_date_slot: { workspaceId, date: day.date, slot: day.slot } }, select: { image: true, imageType: true } });
      return row ? { bytes: row.image, type: row.imageType } : null;
    }
  };
}

export const approvalDeps = (): ApprovalDeps => ({ repo: prismaApprovalRepo(), source: prismaContentSource() });
