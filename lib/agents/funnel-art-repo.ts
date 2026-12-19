// As consultas do cartão de peça sobre o Prisma (servidor). TODA consulta filtra por `workspaceId` (INV-3).
import type { FunnelArtRepo, PieceRef } from '@/lib/agents/funnel-art';
import { toTaskView } from '@/lib/agents/order-repo';
import type { TaskState } from '@/lib/agents/task-types';
import { getPrisma } from '@/lib/prisma';

const pieceSelect = { id: true, funnelId: true, tipo: true, ordem: true, titulo: true, tema: true, dia: true, requestId: true } as const;

const refOf = ({ funnelId, ...row }: Omit<PieceRef, 'funilId'> & { funnelId: string }): PieceRef => ({ ...row, funilId: funnelId });

export function prismaFunnelArtRepo(): FunnelArtRepo {
  const prisma = getPrisma();
  return {
    async findPieces(workspaceId, ids) {
      return (await prisma.funnelPiece.findMany({ where: { workspaceId, id: { in: [...ids] } }, select: pieceSelect })).map(refOf);
    },
    async piecesOfRequests(workspaceId, requestIds) {
      return (await prisma.funnelPiece.findMany({ where: { workspaceId, requestId: { in: [...requestIds] } }, select: pieceSelect })).map(refOf);
    },
    async tasksOfRequests(workspaceId, requestIds) {
      const rows = await prisma.agentTask.findMany({
        where: { workspaceId, requestId: { in: [...requestIds] }, kind: { in: ['post', 'revisao'] } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }]
      });
      return rows.map((row) => ({ view: toTaskView({ ...row, estado: row.estado as TaskState }), input: row.input }));
    }
  };
}
