// Repositório dos pipelines: a interface, a versão sobre o Prisma (servidor) e a de memória (testes). Toda consulta e
// gravação leva `workspaceId`.
import { ApiError } from '@/lib/api-error';
import type { NewPipeline } from '@/lib/pipeline/create';
import { readData, type PipelineRecord } from '@/lib/pipeline/data';
import { latestMetrics, type InsightRow } from '@/lib/pipeline/metrics';
import type { PipelineMetrics } from '@/lib/pipeline/types';

export interface PipelineRepo {
  /** Os mais recentes, sem a imagem. */
  list(workspaceId: string): Promise<PipelineRecord[]>;
  find(workspaceId: string, id: string): Promise<PipelineRecord | null>;
  create(workspaceId: string, data: NewPipeline): Promise<PipelineRecord>;
  /** Lê, transforma e grava sem passar por cima de outra gravação. Nulo se não existe nesta empresa. */
  update(workspaceId: string, id: string, change: (current: PipelineRecord) => PipelineRecord): Promise<PipelineRecord | null>;
  remove(workspaceId: string, id: string): Promise<boolean>;
  /** A publicação é desta empresa e já foi publicada? */
  hasPublication(workspaceId: string, publicationId: string): Promise<boolean>;
  metrics(workspaceId: string, publicationIds: string[]): Promise<Map<string, PipelineMetrics>>;
}

const LIST_LIMIT = 100;
const ATTEMPTS = 5;

interface Row {
  id: string;
  estrategiaId: string | null;
  titulo: string;
  dados: unknown;
  imagem?: string | null;
  publicacaoId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const recordOf = (row: Row): PipelineRecord => ({
  id: row.id,
  estrategiaId: row.estrategiaId,
  titulo: row.titulo,
  imagem: row.imagem ?? null,
  publicacaoId: row.publicacaoId,
  data: readData(row.dados),
  createdAt: row.createdAt,
  updatedAt: row.updatedAt
});

/** O repositório de verdade. O banco só é importado quando um método é chamado. */
export function prismaPipelineRepo(): PipelineRepo {
  const db = async () => (await import('@/lib/prisma')).getPrisma();
  return {
    async list(workspaceId) {
      const rows = await (await db()).pipeline.findMany({ where: { workspaceId }, omit: { imagem: true }, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], take: LIST_LIMIT });
      return rows.map(recordOf);
    },
    async find(workspaceId, id) {
      const row = await (await db()).pipeline.findFirst({ where: { id, workspaceId } });
      return row ? recordOf(row) : null;
    },
    async create(workspaceId, { estrategiaId, titulo, data }) {
      const row = await (await db()).pipeline.create({ data: { workspaceId, estrategiaId, titulo, dados: data as unknown as object } });
      return recordOf(row);
    },
    async update(workspaceId, id, change) {
      const prisma = await db();
      for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
        const row = await prisma.pipeline.findFirst({ where: { id, workspaceId } });
        if (!row) return null;
        const next = change(recordOf(row));
        const updatedAt = new Date();
        const { count } = await prisma.pipeline.updateMany({
          where: { id, workspaceId, versao: row.versao },
          data: {
            dados: next.data as unknown as object,
            publicacaoId: next.publicacaoId,
            // A imagem só é regravada quando muda (é grande)
            ...(next.imagem !== row.imagem ? { imagem: next.imagem } : {}),
            versao: row.versao + 1,
            updatedAt
          }
        });
        if (count > 0) return { ...next, updatedAt };
      }
      throw new ApiError('O pipeline mudou enquanto era salvo. Tente de novo.', 409);
    },
    async remove(workspaceId, id) {
      const { count } = await (await db()).pipeline.deleteMany({ where: { id, workspaceId } });
      return count > 0;
    },
    async hasPublication(workspaceId, publicationId) {
      const row = await (await db()).publication.findFirst({ where: { id: publicationId, workspaceId, estado: 'publicada' }, select: { id: true } });
      return row !== null;
    },
    async metrics(workspaceId, publicationIds) {
      if (publicationIds.length === 0) return new Map();
      const rows = await (await db()).postInsight.findMany({
        where: { workspaceId, publicationId: { in: publicationIds }, ok: true },
        orderBy: { collectedAt: 'desc' },
        distinct: ['publicationId'],
        select: { publicationId: true, collectedAt: true, ok: true, reach: true, saved: true, likes: true, comments: true }
      });
      return latestMetrics(rows);
    }
  };
}

/** Em memória, com a mesma regra por empresa. `publications` e `insights` fazem o papel das outras tabelas. */
export function memoryPipelineRepo(publications: { id: string; workspaceId: string }[] = [], insights: (InsightRow & { workspaceId: string })[] = []): PipelineRepo {
  const items = new Map<string, { workspaceId: string; record: PipelineRecord }>();
  let seq = 0;
  const get = (ws: string, id: string) => {
    const item = items.get(id);
    return item && item.workspaceId === ws ? structuredClone(item.record) : null;
  };
  return {
    async list(ws) {
      return [...items.values()].filter((i) => i.workspaceId === ws).map((i) => ({ ...structuredClone(i.record), imagem: null })).reverse();
    },
    async find(ws, id) {
      return get(ws, id);
    },
    async create(ws, { estrategiaId, titulo, data }) {
      const id = `pip_${++seq}`;
      const record: PipelineRecord = { id, estrategiaId, titulo, imagem: null, publicacaoId: null, data: structuredClone(data), createdAt: new Date(0), updatedAt: new Date(0) };
      items.set(id, { workspaceId: ws, record });
      return structuredClone(record);
    },
    async update(ws, id, change) {
      const current = get(ws, id);
      if (!current) return null;
      const next = change(current);
      items.set(id, { workspaceId: ws, record: structuredClone(next) });
      return next;
    },
    async remove(ws, id) {
      return get(ws, id) !== null && items.delete(id);
    },
    async hasPublication(ws, publicationId) {
      return publications.some((p) => p.id === publicationId && p.workspaceId === ws);
    },
    async metrics(ws, ids) {
      return latestMetrics(insights.filter((i) => i.workspaceId === ws && ids.includes(i.publicationId)));
    }
  };
}
