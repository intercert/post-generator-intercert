// Registro dos impulsionamentos: a interface, a versão sobre o Prisma (servidor) e a de memória (testes). Tudo por empresa.
// `trava` é o id da mídia enquanto o registro impede outra campanha para o mesmo post; o par (empresa, trava) é único no
// banco, o que segura o clique duplo mesmo com dois pedidos ao mesmo tempo.
import type { BoostState } from '@/lib/boost/types';

export interface BoostMedia {
  id: string;
  mediaId: string;
  igUserId: string;
  legenda: string | null;
}

export interface BoostRecord {
  id: string;
  workspaceId: string;
  mediaRowId: string;
  chave: string;
  trava: string | null;
  estado: BoostState;
  titulo: string;
  adAccountId: string;
  campaignId: string | null;
  adSetId: string | null;
  creativeId: string | null;
  adId: string | null;
  diarioCentavos: number;
  totalCentavos: number;
  inicio: string;
  fim: string;
  /** JSON do público confirmado. */
  publico: string;
  linkCodigo: string | null;
  motivo: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewBoost = Omit<BoostRecord, 'id' | 'createdAt' | 'updatedAt' | 'estado' | 'trava' | 'campaignId' | 'adSetId' | 'creativeId' | 'adId' | 'motivo'>;
export type BoostPatch = Partial<Pick<BoostRecord, 'estado' | 'trava' | 'campaignId' | 'adSetId' | 'creativeId' | 'adId' | 'motivo'>>;

export interface BoostRepo {
  media(workspaceId: string, mediaRowId: string): Promise<BoostMedia | null>;
  findByKey(workspaceId: string, chave: string): Promise<BoostRecord | null>;
  find(workspaceId: string, id: string): Promise<BoostRecord | null>;
  findLocked(workspaceId: string, mediaRowId: string): Promise<BoostRecord | null>;
  /** Grava já com estado `criando` e a trava. Nulo quando a chave ou a trava já existe. */
  create(data: NewBoost): Promise<BoostRecord | null>;
  update(workspaceId: string, id: string, patch: BoostPatch): Promise<BoostRecord>;
}

export function memoryBoostRepo(media: (BoostMedia & { workspaceId: string })[] = []): BoostRepo & { rows: BoostRecord[] } {
  const rows: BoostRecord[] = [];
  const copy = (r: BoostRecord | undefined) => (r ? { ...r } : null);
  return {
    rows,
    async media(workspaceId, id) {
      const m = media.find((x) => x.workspaceId === workspaceId && x.id === id);
      return m ? { id: m.id, mediaId: m.mediaId, igUserId: m.igUserId, legenda: m.legenda } : null;
    },
    async findByKey(workspaceId, chave) {
      return copy(rows.find((r) => r.workspaceId === workspaceId && r.chave === chave));
    },
    async find(workspaceId, id) {
      return copy(rows.find((r) => r.workspaceId === workspaceId && r.id === id));
    },
    async findLocked(workspaceId, mediaRowId) {
      return copy(rows.find((r) => r.workspaceId === workspaceId && r.trava === mediaRowId));
    },
    async create(data) {
      if (rows.some((r) => r.workspaceId === data.workspaceId && (r.chave === data.chave || r.trava === data.mediaRowId))) return null;
      const now = new Date();
      const row: BoostRecord = { ...data, id: `boost-${rows.length + 1}`, trava: data.mediaRowId, estado: 'criando', campaignId: null, adSetId: null, creativeId: null, adId: null, motivo: null, createdAt: now, updatedAt: now };
      rows.push(row);
      return { ...row };
    },
    async update(workspaceId, id, patch) {
      const row = rows.find((r) => r.workspaceId === workspaceId && r.id === id);
      if (!row) throw new Error('Registro não encontrado.');
      Object.assign(row, patch, { updatedAt: new Date() });
      return { ...row };
    }
  };
}
