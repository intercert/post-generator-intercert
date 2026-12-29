// As marcas de "não precisa responder" sobre o Prisma. Só use no servidor. A chave guardada é o hash do ID da Meta
// (os IDs de mensagem são longos demais para um índice único).
import { createHash } from 'node:crypto';
import { getPrisma } from '@/lib/prisma';
import type { MarkRepo } from './service';

export const markHash = (key: string) => createHash('sha256').update(key).digest('hex');

export function prismaMarkRepo(): MarkRepo {
  const prisma = getPrisma();
  return {
    async keys(workspaceId, kind) {
      const rows = await prisma.caixaSocialMarca.findMany({ where: { workspaceId, tipo: kind }, orderBy: { createdAt: 'desc' }, take: 1000, select: { chave: true } });
      const hashes = new Set(rows.map((r) => r.chave));
      // Quem consulta pergunta pelo ID; a comparação é pelo hash
      return { has: (key: string) => hashes.has(markHash(key)) };
    },
    async set(workspaceId, kind, key, marked) {
      const chave = markHash(key);
      if (!marked) {
        await prisma.caixaSocialMarca.deleteMany({ where: { workspaceId, tipo: kind, chave } });
        return;
      }
      await prisma.caixaSocialMarca.upsert({
        where: { workspaceId_tipo_chave: { workspaceId, tipo: kind, chave } },
        update: {},
        create: { workspaceId, tipo: kind, chave }
      });
    }
  };
}
