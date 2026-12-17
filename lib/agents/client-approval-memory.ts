// Repositório e fonte de conteúdo em memória, só para os testes (sem banco). Imitam as regras do Prisma: um link ativo por
// item (criar outro cancela o anterior), resposta atômica só em link `aguardando` e dentro da validade.
import type { ApprovalRepo, ApprovalRow, ApprovalTarget, ClientView, ContentSource } from '@/lib/agents/client-approval';

const sameTarget = (row: ApprovalRow, target: ApprovalTarget): boolean => (target.taskId ? row.taskId === target.taskId : row.taskId === null && row.date === target.date && row.slot === target.slot);

export interface MemoryApprovalRepo extends ApprovalRepo {
  rows: ApprovalRow[];
}

export function memoryApprovalRepo(): MemoryApprovalRepo {
  const rows: ApprovalRow[] = [];
  let n = 0;
  const newestFirst = (list: ApprovalRow[]) => [...list].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id));
  return {
    rows,
    async create({ workspaceId, target, tokenHash, expiraEm, now }) {
      for (const r of rows) if (r.workspaceId === workspaceId && sameTarget(r, target) && r.estado === 'aguardando') r.estado = 'cancelado';
      const row: ApprovalRow = {
        id: `ca${++n}`,
        workspaceId,
        taskId: target.taskId ?? null,
        date: target.date ?? null,
        slot: target.slot ?? null,
        tokenHash,
        estado: 'aguardando',
        nomeCliente: null,
        comentario: null,
        expiraEm,
        respondidoEm: null,
        createdAt: now
      };
      rows.push(row);
      return { ...row };
    },
    async findByHash(tokenHash) {
      const row = rows.find((r) => r.tokenHash === tokenHash);
      return row ? { ...row } : null;
    },
    async respond({ id, estado, nomeCliente, comentario, now }) {
      const row = rows.find((r) => r.id === id);
      if (!row || row.estado !== 'aguardando' || row.expiraEm.getTime() <= now.getTime()) return false;
      Object.assign(row, { estado, nomeCliente, comentario, respondidoEm: now });
      return true;
    },
    async cancel({ workspaceId, target }) {
      const active = rows.filter((r) => r.workspaceId === workspaceId && sameTarget(r, target) && r.estado === 'aguardando');
      active.forEach((r) => (r.estado = 'cancelado'));
      return active.length;
    },
    async listFor(workspaceId, target) {
      return newestFirst(rows.filter((r) => r.workspaceId === workspaceId && sameTarget(r, target))).map((r) => ({ ...r }));
    },
    async listForTasks(workspaceId, taskIds) {
      return newestFirst(rows.filter((r) => r.workspaceId === workspaceId && r.taskId !== null && taskIds.includes(r.taskId))).map((r) => ({ ...r }));
    }
  };
}

export interface MemorySource extends ContentSource {
  /** O que `describe` devolve, por `workspaceId` + chave do item (`task:<id>` ou `day:<data>:<slot>`). */
  items: Map<string, ClientView>;
  images: Map<string, { bytes: Uint8Array; type: string }>;
}

export const itemKey = (workspaceId: string, target: ApprovalTarget): string => `${workspaceId}|${target.taskId ? `task:${target.taskId}` : `day:${target.date}:${target.slot}`}`;

export function memorySource(): MemorySource {
  const items = new Map<string, ClientView>();
  const images = new Map<string, { bytes: Uint8Array; type: string }>();
  return {
    items,
    images,
    async describe(workspaceId, target) {
      return items.get(itemKey(workspaceId, target)) ?? null;
    },
    async image(workspaceId, target) {
      return images.get(itemKey(workspaceId, target)) ?? null;
    }
  };
}
