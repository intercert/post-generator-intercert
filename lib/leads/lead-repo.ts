// O repositório dos leads: a interface que as frentes usam, a versão sobre o Prisma (servidor) e a de memória (testes).
// Toda consulta e toda gravação levam `workspaceId` (INV-3). Sem regra de negócio: validar e resumir ficam nos módulos da frente.
import { isLeadOrigin, isLeadStage, type LeadEdit, type LeadInput, type LeadOrigin, type LeadStage, type LeadView } from '@/lib/leads/lead-types';

export interface LeadFilter {
  estagio?: LeadStage;
  funnelId?: string;
}

export interface LeadRepo {
  list(workspaceId: string, filter?: LeadFilter): Promise<LeadView[]>;
  find(workspaceId: string, id: string): Promise<LeadView | null>;
  create(workspaceId: string, input: LeadInput): Promise<LeadView>;
  /** Muda só o que veio (`null` limpa); devolve o lead novo, ou nulo se ele não existe nesta empresa. */
  update(workspaceId: string, id: string, edit: LeadEdit): Promise<LeadView | null>;
  remove(workspaceId: string, id: string): Promise<boolean>;
}

interface Row {
  id: string;
  nome: string;
  contato: string | null;
  origem: string;
  funnelId: string | null;
  pieceId: string | null;
  estagio: string;
  valorCentavos: number | null;
  notas: string | null;
  proximaAcao: string | null;
  proximaData: string | null;
  linkId?: string | null;
  aceiteEm?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Linha do banco para o app; origem desconhecida vira "outro" e estágio desconhecido vira "novo" (a linha nunca derruba a tela). */
export function leadOf(row: Row): LeadView {
  const origem: LeadOrigin = isLeadOrigin(row.origem) ? row.origem : 'outro';
  const estagio: LeadStage = isLeadStage(row.estagio) ? row.estagio : 'novo';
  return { id: row.id, nome: row.nome, contato: row.contato, origem, funnelId: row.funnelId, pieceId: row.pieceId, estagio, valorCentavos: row.valorCentavos, notas: row.notas, proximaAcao: row.proximaAcao, proximaData: row.proximaData, linkId: row.linkId ?? null, aceiteEm: row.aceiteEm?.toISOString() ?? null, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

const nullable = <T,>(v: T | undefined): T | null => (v === undefined ? null : v);

/** O repositório de verdade. Importa o banco só quando é chamado, para os testes não o carregarem. */
export async function prismaLeadRepo(): Promise<LeadRepo> {
  const { getPrisma } = await import('@/lib/prisma');
  const prisma = getPrisma();
  return {
    async list(workspaceId, filter) {
      const rows = await prisma.lead.findMany({
        where: { workspaceId, ...(filter?.estagio ? { estagio: filter.estagio } : {}), ...(filter?.funnelId ? { funnelId: filter.funnelId } : {}) },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: 500
      });
      return rows.map(leadOf);
    },
    async find(workspaceId, id) {
      const row = await prisma.lead.findFirst({ where: { id, workspaceId } });
      return row ? leadOf(row) : null;
    },
    async create(workspaceId, input) {
      const row = await prisma.lead.create({
        data: { workspaceId, nome: input.nome, contato: nullable(input.contato), origem: input.origem, funnelId: nullable(input.funnelId), pieceId: nullable(input.pieceId), valorCentavos: nullable(input.valorCentavos), notas: nullable(input.notas), proximaAcao: nullable(input.proximaAcao), proximaData: nullable(input.proximaData), linkId: nullable(input.linkId) }
      });
      return leadOf(row);
    },
    async update(workspaceId, id, edit) {
      const { count } = await prisma.lead.updateMany({ where: { id, workspaceId }, data: edit });
      if (count === 0) return null;
      const row = await prisma.lead.findFirst({ where: { id, workspaceId } });
      return row ? leadOf(row) : null;
    },
    async remove(workspaceId, id) {
      const { count } = await prisma.lead.deleteMany({ where: { id, workspaceId } });
      return count > 0;
    }
  };
}

/** Repositório em memória com a mesma regra por empresa; não precisa de banco. */
export function memoryLeadRepo(now: () => Date = () => new Date(0)): LeadRepo & { dump(): LeadView[] } {
  const rows = new Map<string, { workspaceId: string; view: LeadView }>();
  let seq = 0;
  const get = (ws: string, id: string) => {
    const r = rows.get(id);
    return r && r.workspaceId === ws ? r : null;
  };
  return {
    dump: () => [...rows.values()].map((r) => r.view),
    async list(ws, filter) {
      return [...rows.values()]
        .filter((r) => r.workspaceId === ws && (!filter?.estagio || r.view.estagio === filter.estagio) && (!filter?.funnelId || r.view.funnelId === filter.funnelId))
        .map((r) => r.view)
        .reverse();
    },
    async find(ws, id) {
      return get(ws, id)?.view ?? null;
    },
    async create(ws, input) {
      const id = `lead_${++seq}`;
      const at = now().toISOString();
      const view: LeadView = { id, nome: input.nome, contato: nullable(input.contato), origem: input.origem, funnelId: nullable(input.funnelId), pieceId: nullable(input.pieceId), estagio: 'novo', valorCentavos: nullable(input.valorCentavos), notas: nullable(input.notas), proximaAcao: nullable(input.proximaAcao), proximaData: nullable(input.proximaData), linkId: nullable(input.linkId), createdAt: at, updatedAt: at };
      rows.set(id, { workspaceId: ws, view });
      return view;
    },
    async update(ws, id, edit) {
      const r = get(ws, id);
      if (!r) return null;
      r.view = { ...r.view, ...Object.fromEntries(Object.entries(edit).filter(([, v]) => v !== undefined)), updatedAt: now().toISOString() } as LeadView;
      return r.view;
    },
    async remove(ws, id) {
      return get(ws, id) ? rows.delete(id) : false;
    }
  };
}
