// A memória do cliente em memória, para os testes (sem banco). Faz o mesmo filtro por empresa que o repositório do Prisma.
import type { MemoryCreate, MemoryItem, MemoryPatch, MemoryRepo } from '@/lib/agents/memory';

export interface TestMemoryRepo extends MemoryRepo {
  rows: MemoryItem[];
}

export function testMemoryRepo(seed: MemoryItem[] = []): TestMemoryRepo {
  let n = seed.length;
  const repo: TestMemoryRepo = {
    rows: [...seed],
    async list(workspaceId) {
      return repo.rows.filter((r) => r.workspaceId === workspaceId).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },
    async find(workspaceId, id) {
      return repo.rows.find((r) => r.id === id && r.workspaceId === workspaceId) ?? null;
    },
    async create(workspaceId, data: MemoryCreate) {
      n += 1;
      const row: MemoryItem = { id: `m${n}`, workspaceId, ...data, createdAt: new Date(2026, 11, 17, 10, n), updatedAt: new Date(2026, 11, 17, 10, n) };
      repo.rows.push(row);
      return row;
    },
    async update(workspaceId, id, patch: MemoryPatch) {
      const row = repo.rows.find((r) => r.id === id && r.workspaceId === workspaceId);
      if (!row) return null;
      Object.assign(row, patch);
      return row;
    },
    async remove(workspaceId, id) {
      const before = repo.rows.length;
      repo.rows = repo.rows.filter((r) => !(r.id === id && r.workspaceId === workspaceId));
      return repo.rows.length < before;
    }
  };
  return repo;
}

export const memItem = (over: Partial<MemoryItem> = {}): MemoryItem => ({
  id: 'm0',
  workspaceId: 'ws1',
  tipo: 'preferencia',
  texto: 'Falar de forma simples',
  origem: 'dono',
  ativo: true,
  createdAt: new Date('2026-12-10T10:00:00Z'),
  updatedAt: new Date('2026-12-10T10:00:00Z'),
  ...over
});
