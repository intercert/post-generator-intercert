// Repositório das publicações sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { PublicationRepo } from '@/lib/publishing/publish';
import type { PublicationEstado, PublicationView } from '@/lib/publishing/types';

const viewSelect = { id: true, estado: true, motivo: true, mediaId: true, approvedAt: true, agendadaPara: true, publishedAt: true } as const;

type ViewRow = {
  id: string;
  estado: PublicationEstado;
  motivo: string | null;
  mediaId: string | null;
  approvedAt: Date;
  agendadaPara: Date | null;
  publishedAt: Date | null;
};

function viewOf(row: ViewRow): PublicationView {
  return {
    id: row.id,
    estado: row.estado,
    motivo: row.motivo,
    mediaId: row.mediaId,
    approvedAt: row.approvedAt.toISOString(),
    agendadaPara: row.agendadaPara ? row.agendadaPara.toISOString() : null,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null
  };
}

export function prismaPublicationRepo(): PublicationRepo {
  const prisma = getPrisma();
  return {
    async postOfDay(workspaceId, date, slot) {
      const row = await prisma.post.findUnique({
        where: { workspaceId_date_slot: { workspaceId, date, slot } },
        select: { formatId: true, legenda: true, image: true, imageProvider: true, carouselTaskId: true }
      });
      return row ? { formatId: row.formatId, legenda: row.legenda, image: new Uint8Array(row.image), imageProvider: row.imageProvider, carousel: !!row.carouselTaskId } : null;
    },

    async blocking(workspaceId, date, slot, exceptId) {
      const row = await prisma.publication.findFirst({
        where: { workspaceId, date, slot, estado: { in: ['publicando', 'publicada', 'agendada'] }, ...(exceptId ? { id: { not: exceptId } } : {}) },
        select: { estado: true }
      });
      return row ? row.estado : null;
    },

    async create(workspaceId, data) {
      return prisma.publication.create({
        data: { workspaceId, ...data, jpeg: new Uint8Array(data.jpeg), estado: data.agendadaPara ? 'agendada' : 'aprovada' },
        select: { id: true }
      });
    },

    async claim(id, from = 'aprovada') {
      const { count } = await prisma.publication.updateMany({ where: { id, estado: from }, data: { estado: 'publicando' } });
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

    async due(now, limit) {
      const rows = await prisma.publication.findMany({
        where: { estado: 'agendada', agendadaPara: { lte: now } },
        orderBy: { agendadaPara: 'asc' },
        take: limit,
        select: { id: true, workspaceId: true, date: true, slot: true, igUserId: true, legenda: true, agendadaPara: true, creationId: true }
      });
      return rows.flatMap((r) => (r.agendadaPara ? [{ ...r, agendadaPara: r.agendadaPara }] : []));
    },

    async stuck(before, limit) {
      return prisma.publication.findMany({
        where: { estado: 'publicando', updatedAt: { lt: before } },
        orderBy: { updatedAt: 'asc' },
        take: limit,
        select: { id: true, workspaceId: true, date: true, slot: true, igUserId: true, creationId: true, updatedAt: true }
      });
    },

    async cancelScheduled(workspaceId, id) {
      const { count } = await prisma.publication.updateMany({
        where: { id, workspaceId, estado: 'agendada' },
        data: { estado: 'aprovada', agendadaPara: null }
      });
      if (count !== 1) return null;
      return viewOf(await prisma.publication.findUniqueOrThrow({ where: { id }, select: viewSelect }));
    },

    async jpegOf(id) {
      const row = await prisma.publication.findUnique({ where: { id }, select: { jpeg: true } });
      return row ? new Uint8Array(row.jpeg) : null;
    }
  };
}
