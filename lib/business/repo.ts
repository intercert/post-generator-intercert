// Repositório da ficha do negócio: a interface, a versão sobre o Prisma (servidor) e a de memória (testes). Toda
// consulta e gravação leva `workspaceId` (INV-3).
import type { BusinessProfile } from '@/lib/business/types';
import { readBusiness } from '@/lib/business/validate';

export interface BusinessRepo {
  /** A ficha vazia quando a empresa ainda não preencheu. */
  find(workspaceId: string): Promise<BusinessProfile>;
  save(workspaceId: string, ficha: BusinessProfile): Promise<BusinessProfile>;
}

/** O repositório de verdade. O banco só é importado quando um método é chamado. */
export function prismaBusinessRepo(): BusinessRepo {
  const db = async () => (await import('@/lib/prisma')).getPrisma();
  return {
    async find(workspaceId) {
      const row = await (await db()).businessProfile.findUnique({ where: { workspaceId } });
      return readBusiness(row?.dados);
    },
    async save(workspaceId, ficha) {
      const dados = ficha as unknown as object;
      const row = await (await db()).businessProfile.upsert({ where: { workspaceId }, create: { workspaceId, dados }, update: { dados } });
      return readBusiness(row.dados);
    }
  };
}

export function memoryBusinessRepo(): BusinessRepo {
  const items = new Map<string, BusinessProfile>();
  return {
    async find(ws) {
      return readBusiness(items.get(ws));
    },
    async save(ws, ficha) {
      items.set(ws, structuredClone(ficha));
      return readBusiness(ficha);
    }
  };
}
