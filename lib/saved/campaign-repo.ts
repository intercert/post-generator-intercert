// Campanhas completas salvas: só o pedido e os ids dos resultados (cada um já está salvo na própria tabela).
import { CAMPAIGN_LINKS, type CampaignLinks, type CampaignRecord } from './types';

export interface NewCampaign {
  pedido: string;
  comPesquisa: boolean;
}

export interface CampaignRepo {
  list(workspaceId: string): Promise<CampaignRecord[]>;
  find(workspaceId: string, id: string): Promise<CampaignRecord | null>;
  create(workspaceId: string, data: NewCampaign): Promise<CampaignRecord>;
  /** Devolve falso se a campanha não existe nesta empresa. */
  link(workspaceId: string, id: string, links: CampaignLinks): Promise<boolean>;
  remove(workspaceId: string, id: string): Promise<boolean>;
}

type Row = { id: string; pedido: string; comPesquisa: boolean; createdAt: Date } & Partial<Record<(typeof CAMPAIGN_LINKS)[number], string | null>>;

function recordOf(row: Row): CampaignRecord {
  const record: CampaignRecord = { id: row.id, pedido: row.pedido, comPesquisa: row.comPesquisa, createdAt: row.createdAt.toISOString() };
  for (const key of CAMPAIGN_LINKS) {
    const value = row[key];
    if (value) record[key] = value;
  }
  return record;
}

export function prismaCampaignRepo(): CampaignRepo {
  const db = async () => (await import('@/lib/prisma')).getPrisma();
  return {
    async list(workspaceId) {
      const rows = await (await db()).savedCampaign.findMany({ where: { workspaceId }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100 });
      return rows.map(recordOf);
    },
    async find(workspaceId, id) {
      const row = await (await db()).savedCampaign.findFirst({ where: { id, workspaceId } });
      return row ? recordOf(row) : null;
    },
    async create(workspaceId, data) {
      return recordOf(await (await db()).savedCampaign.create({ data: { workspaceId, ...data } }));
    },
    async link(workspaceId, id, links) {
      const { count } = await (await db()).savedCampaign.updateMany({ where: { id, workspaceId }, data: links });
      return count > 0;
    },
    async remove(workspaceId, id) {
      const { count } = await (await db()).savedCampaign.deleteMany({ where: { id, workspaceId } });
      return count > 0;
    }
  };
}

export function memoryCampaignRepo(): CampaignRepo {
  const items = new Map<string, { workspaceId: string; record: CampaignRecord }>();
  let seq = 0;
  const get = (ws: string, id: string) => {
    const item = items.get(id);
    return item && item.workspaceId === ws ? item : null;
  };
  return {
    async list(ws) {
      return [...items.values()].filter((i) => i.workspaceId === ws).map((i) => i.record).reverse();
    },
    async find(ws, id) {
      return get(ws, id)?.record ?? null;
    },
    async create(ws, data) {
      const record: CampaignRecord = { ...data, id: `cam_${++seq}`, createdAt: new Date(0).toISOString() };
      items.set(record.id, { workspaceId: ws, record });
      return record;
    },
    async link(ws, id, links) {
      const item = get(ws, id);
      if (item) item.record = { ...item.record, ...links };
      return item !== null;
    },
    async remove(ws, id) {
      return get(ws, id) !== null && items.delete(id);
    }
  };
}
