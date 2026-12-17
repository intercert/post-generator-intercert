// O repositório da memória do cliente sobre o Prisma (servidor). Toda consulta e toda gravação levam `workspaceId`: uma
// linha de outra empresa nunca é lida, mudada nem apagada. A regra fica em `memory.ts`, que não conhece o banco.
import { currentWorkspaceId } from '@/lib/db';
import { getPrisma } from '@/lib/prisma';
import { isMemoryType, memoryBlock, MEMORY_ORIGINS, type MemoryItem, type MemoryOrigin, type MemoryRepo } from '@/lib/agents/memory';

interface Row {
  id: string;
  workspaceId: string;
  tipo: string;
  texto: string;
  origem: string;
  ativo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Linha do banco para o tipo do app; null se o tipo gravado não é um dos conhecidos (a linha é ignorada, não derruba a lista). */
function itemOf(row: Row): MemoryItem | null {
  if (!isMemoryType(row.tipo)) return null;
  const origem: MemoryOrigin = (MEMORY_ORIGINS as readonly string[]).includes(row.origem) ? (row.origem as MemoryOrigin) : 'dono';
  return { id: row.id, workspaceId: row.workspaceId, tipo: row.tipo, texto: row.texto, origem, ativo: row.ativo, createdAt: row.createdAt, updatedAt: row.updatedAt };
}

const present = (rows: Row[]): MemoryItem[] => rows.map(itemOf).filter((i): i is MemoryItem => i !== null);

export function prismaMemoryRepo(): MemoryRepo {
  const prisma = getPrisma();
  return {
    async list(workspaceId) {
      return present(await prisma.clientMemory.findMany({ where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] }));
    },
    async find(workspaceId, id) {
      const row = await prisma.clientMemory.findFirst({ where: { id, workspaceId } });
      return row ? itemOf(row) : null;
    },
    async create(workspaceId, data) {
      const row = await prisma.clientMemory.create({ data: { workspaceId, tipo: data.tipo, texto: data.texto, origem: data.origem, ativo: data.ativo } });
      return itemOf(row)!;
    },
    async update(workspaceId, id, patch) {
      const { count } = await prisma.clientMemory.updateMany({ where: { id, workspaceId }, data: patch });
      if (count === 0) return null;
      const row = await prisma.clientMemory.findFirst({ where: { id, workspaceId } });
      return row ? itemOf(row) : null;
    },
    async remove(workspaceId, id) {
      const { count } = await prisma.clientMemory.deleteMany({ where: { id, workspaceId } });
      return count > 0;
    }
  };
}

/** Quantas propostas esperam o dono, por cliente (só a contagem, nunca o texto). */
export async function pendingByWorkspace(workspaceIds: readonly string[]): Promise<Record<string, number>> {
  if (workspaceIds.length === 0) return {};
  const rows = await getPrisma().clientMemory.groupBy({
    by: ['workspaceId'],
    where: { workspaceId: { in: [...workspaceIds] }, ativo: false, origem: { not: 'dono' } },
    _count: { _all: true }
  });
  return Object.fromEntries(rows.map((r) => [r.workspaceId, r._count._all]));
}

/**
 * O bloco de memória do cliente para os prompts dos agentes: só os itens ligados. NUNCA lança: sem banco, sem tabela ou com
 * qualquer erro, devolve "" e o agente trabalha como antes (a memória é um reforço, não pode derrubar a geração).
 */
export async function loadMemoryBlock(workspaceId: string): Promise<string> {
  try {
    const rows = await getPrisma().clientMemory.findMany({ where: { workspaceId, ativo: true }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 });
    return memoryBlock(present(rows));
  } catch {
    return '';
  }
}

/** O mesmo bloco, para o cliente ativo do pedido (a geração de posts não recebe o id da empresa). Também nunca lança. */
export async function loadActiveClientMemory(): Promise<string> {
  try {
    return await loadMemoryBlock(await currentWorkspaceId());
  } catch {
    return '';
  }
}
