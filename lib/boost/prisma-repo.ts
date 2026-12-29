// Repositório dos impulsionamentos sobre o Prisma. Só use no servidor.
import type { BoostRecord, BoostRepo } from '@/lib/boost/repo';
import type { BoostState } from '@/lib/boost/types';
import { getPrisma } from '@/lib/prisma';

export function prismaBoostRepo(): BoostRepo {
  const prisma = getPrisma();
  const of = <T extends { estado: string }>(row: T | null) => (row ? ({ ...row, estado: row.estado as BoostState } as unknown as BoostRecord) : null);
  return {
    async media(workspaceId, id) {
      return prisma.instagramMedia.findFirst({ where: { id, workspaceId }, select: { id: true, mediaId: true, igUserId: true, legenda: true } });
    },
    async findByKey(workspaceId, chave) {
      return of(await prisma.boost.findFirst({ where: { workspaceId, chave } }));
    },
    async find(workspaceId, id) {
      return of(await prisma.boost.findFirst({ where: { workspaceId, id } }));
    },
    async findLocked(workspaceId, mediaRowId) {
      return of(await prisma.boost.findFirst({ where: { workspaceId, trava: mediaRowId } }));
    },
    async create(data) {
      try {
        return of(await prisma.boost.create({ data: { ...data, estado: 'criando', trava: data.mediaRowId } }));
      } catch (error) {
        if ((error as { code?: unknown }).code === 'P2002') return null;
        throw error;
      }
    },
    async update(workspaceId, id, patch) {
      await prisma.boost.updateMany({ where: { id, workspaceId }, data: patch });
      return of(await prisma.boost.findFirstOrThrow({ where: { id, workspaceId } })) as BoostRecord;
    }
  };
}
