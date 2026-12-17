// A tarefa `funil` da caixa de Aprovações. Puro e sem dependências pesadas (nada de IA, banco nem Next), porque a caixa
// (`inbox-view.ts`) e a decisão (`decide.ts`) leem o `output` por aqui.
//
// O `output` é `{ funnelId }` (FunnelTaskOutput): o funil em si fica nas tabelas. Junto vai um retrato curto da proposta
// (`resumo`, `etapas`, `totalPecas`) só para a caixa mostrar o que está sendo aprovado sem outra consulta; ele é lido com
// desconfiança (o que está no banco pode ser de uma versão antiga) e nunca é a fonte da verdade: quem manda é o funil.
import { FUNNEL_LIMITS, FUNNEL_STAGES, isFunnelStage, type FunnelPlan, type FunnelStage, type FunnelTaskOutput } from '@/lib/agents/funnel-types';

export const FUNNEL_AGENT = 'arquiteto-de-funil';
export const FUNNEL_KIND = 'funil';

/** Um id de funil do banco (cuid) ou do repositório de testes; qualquer outra coisa não é um id. */
const FUNNEL_ID = /^[A-Za-z0-9_-]{1,40}$/;

export const isFunnelId = (value: unknown): value is string => typeof value === 'string' && FUNNEL_ID.test(value);

/** Uma etapa como a caixa a mostra. */
export interface FunnelSnapshotStage {
  etapa: FunnelStage;
  objetivo: string;
  mensagem: string;
  metrica: string;
  diaInicio: number;
  diaFim: number;
}

export interface FunnelTaskSnapshot extends FunnelTaskOutput {
  resumo?: string;
  etapas?: FunnelSnapshotStage[];
  totalPecas?: number;
}

/** O que se grava em `AgentTask.output`: o ponteiro para o funil mais o retrato curto do plano. */
export function funnelTaskOutput(funnelId: string, plan: Pick<FunnelPlan, 'resumo' | 'etapas' | 'pecas'>): FunnelTaskSnapshot {
  return {
    funnelId,
    resumo: plan.resumo.slice(0, FUNNEL_LIMITS.resumo),
    etapas: plan.etapas.map((e) => ({ etapa: e.etapa, objetivo: e.objetivo, mensagem: e.mensagem, metrica: e.metrica, diaInicio: e.diaInicio, diaFim: e.diaFim })),
    totalPecas: plan.pecas.length
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const day = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(1, Math.min(365, Math.round(v))) : 1);

/** O id do funil que a tarefa guarda; nulo se o `output` não é um objeto ou o id não parece um id. */
export function readFunnelId(output: unknown): string | null {
  return isObj(output) && isFunnelId(output.funnelId) ? output.funnelId : null;
}

/** Lê o `output` inteiro sem confiar nele: campo ausente ou fora do formato some, etapa desconhecida é ignorada. */
export function readFunnelTask(output: unknown): { funnelId: string | null; resumo: string; etapas: FunnelSnapshotStage[]; totalPecas: number | null } {
  const root = isObj(output) ? output : {};
  const etapas: FunnelSnapshotStage[] = [];
  for (const raw of Array.isArray(root.etapas) ? root.etapas : []) {
    if (etapas.length >= FUNNEL_STAGES.length) break;
    if (!isObj(raw) || !isFunnelStage(raw.etapa) || etapas.some((e) => e.etapa === raw.etapa)) continue;
    etapas.push({
      etapa: raw.etapa,
      objetivo: text(raw.objetivo, FUNNEL_LIMITS.etapaCampo),
      mensagem: text(raw.mensagem, FUNNEL_LIMITS.etapaCampo),
      metrica: text(raw.metrica, FUNNEL_LIMITS.etapaCampo),
      diaInicio: day(raw.diaInicio),
      diaFim: day(raw.diaFim)
    });
  }
  const total = typeof root.totalPecas === 'number' && Number.isFinite(root.totalPecas) && root.totalPecas >= 0 ? Math.round(root.totalPecas) : null;
  return { funnelId: readFunnelId(output), resumo: text(root.resumo, FUNNEL_LIMITS.resumo), etapas, totalPecas: total };
}
