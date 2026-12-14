// Repositório das publicações sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { PublicationRepo } from '@/lib/publishing/publish';
import type { PublicationEstado, PublicationView } from '@/lib/publishing/types';

const viewSelect = { id: true, estado: true, motivo: true, mediaId: true, approvedAt: true, publishedAt: true } as const;

type ViewRow = {
  id: string;
  estado: PublicationEstado;
  motivo: string | null;
  mediaId: string | null;
  approvedAt: Date;
  publishedAt: Date | null;
};

function viewOf(row: ViewRow): PublicationView {
  return {
    id: row.id,
    estado: row.estado,
    motivo: row.motivo,
    mediaId: row.mediaId,
    approvedAt: row.approvedAt.toISOString(),
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null
  };
}

export function prismaPublicationRepo(): PublicationRepo {
  const prisma = getPrisma();
  return {
    async postOfDay(workspaceId, date, slot) {
      const row = await prisma.post.findUnique({
        where: { workspaceId_date_slot: { workspaceId, date, slot } },
        select: { formatId: true, legenda: true, image: true }
      });
      return row ? { formatId: row.formatId, legenda: row.legenda, image: new Uint8Array(row.image) } : null;
    },

    async blocking(workspaceId, date, slot, exceptId) {
      const count = await prisma.publication.count({
        where: { workspaceId, date, slot, estado: { in: ['publicando', 'publicada'] }, ...(exceptId ? { id: { not: exceptId } } : {}) }
      });
      return count > 0;
    },

    async create(workspaceId, data) {
      return prisma.publication.create({
        data: { workspaceId, ...data, jpeg: new Uint8Array(data.jpeg), estado: 'aprovada' },
        select: { id: true }
      });
    },

    async claim(id) {
      const { count } = await prisma.publication.updateMany({ where: { id, estado: 'aprovada' }, data: { estado: 'publicando' } });
      return count === 1;
    },

    async saveCreationId(id, creationId) {
      await prisma.publication.update({ where: { id }, data: { creationId } });
    },

    async markPublished({ workspaceId, id, date, slot, mediaId, publishedAt }) {
      const [row] = await prisma.$transaction([
        prisma.publication.update({ where: { id }, data: { estado: 'publicada', mediaId, publishedAt, motivo: null }, select: viewSelect }),
        // O calendário só vira "postado" aqui, junto da publicação (AD-4)
        prisma.calendarEntry.updateMany({ where: { workspaceId, date, slot }, data: { status: 'postado' } })
      ]);
      return viewOf(row);
    },

    async markFailed(id, motivo) {
      return viewOf(await prisma.publication.update({ where: { id }, data: { estado: 'falhou', motivo: motivo.slice(0, 2000) }, select: viewSelect }));
    },

    async latestOfDay(workspaceId, date, slot) {
      const row = await prisma.publication.findFirst({ where: { workspaceId, date, slot }, orderBy: { createdAt: 'desc' }, select: viewSelect });
      return row ? viewOf(row) : null;
    },

    async jpegOf(id) {
      const row = await prisma.publication.findUnique({ where: { id }, select: { jpeg: true } });
      return row ? new Uint8Array(row.jpeg) : null;
    }
  };
}
