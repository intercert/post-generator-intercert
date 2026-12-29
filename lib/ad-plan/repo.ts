// Um plano por estratégia ou funil, sempre por empresa (INV-3).
import { getPrisma } from '@/lib/prisma';
import type { AdOrigin, AdPlan, AdPlanView } from './types';

interface Row {
  origem: string;
  origemId: string;
  plano: unknown;
  analisadoEm: Date;
}

// O JSON gravado passou pela validação antes de entrar
const viewOf = (row: Row): AdPlanView => ({ ...(row.plano as AdPlan), origem: row.origem as AdOrigin, origemId: row.origemId, analisadoEm: row.analisadoEm.toISOString() });

const json = ({ momento, fontes, canais, itens, avisos }: AdPlan) => ({ momento, fontes, canais, itens, avisos }) as unknown as object;

export async function findAdPlan(workspaceId: string, origem: AdOrigin, origemId: string): Promise<AdPlanView | null> {
  const row = await getPrisma().adPlan.findUnique({ where: { workspaceId_origem_origemId: { workspaceId, origem, origemId } } });
  return row ? viewOf(row) : null;
}

/** Análise nova substitui a anterior (e as aprovações dela). */
export async function saveAnalysis(workspaceId: string, origem: AdOrigin, origemId: string, plan: AdPlan): Promise<AdPlanView> {
  const data = { plano: json(plan), analisadoEm: new Date() };
  const row = await getPrisma().adPlan.upsert({
    where: { workspaceId_origem_origemId: { workspaceId, origem, origemId } },
    create: { workspaceId, origem, origemId, ...data },
    update: data
  });
  return viewOf(row);
}

export async function saveEdit(workspaceId: string, plan: AdPlanView): Promise<AdPlanView> {
  const where = { workspaceId_origem_origemId: { workspaceId, origem: plan.origem, origemId: plan.origemId } };
  return viewOf(await getPrisma().adPlan.update({ where, data: { plano: json(plan) } }));
}
