// Aprovação dos itens e o prompt para o agente. Funções puras.
import { AD_LIMITS, AD_NETWORK_LABEL, type AdBrief, type AdNetwork, type AdPlan, type AdPlanEdit, type AdPlanView } from './types';

export function applyEdit<T extends AdPlan>(plan: T, edit: AdPlanEdit): T {
  const itens = plan.itens.map((item) => {
    if (edit.todos) return { ...item, aprovado: true };
    if (item.id !== edit.item?.id) return item;
    const valor = edit.item.valor?.trim().slice(0, AD_LIMITS.valor);
    // Texto trocado precisa de nova aprovação
    if (valor && valor !== item.valor) return { ...item, valor, alterado: true, aprovado: false };
    return edit.item.aprovado === undefined ? item : { ...item, aprovado: edit.item.aprovado };
  });
  return { ...plan, itens };
}

export const approval = (plan: Pick<AdPlan, 'itens'>) => ({ aprovados: plan.itens.filter((i) => i.aprovado).length, total: plan.itens.length });

export const allApproved = (plan: Pick<AdPlan, 'itens'>) => plan.itens.length > 0 && plan.itens.every((i) => i.aprovado);

/** O prompt para o agente do dono; nulo enquanto algum item não foi aprovado ou a rede não está no plano. */
export function agentPrompt(plan: AdPlanView, rede: AdNetwork, brief: AdBrief, empresa: string): string | null {
  if (!allApproved(plan) || !plan.canais.some((c) => c.rede === rede)) return null;
  const itens = plan.itens.filter((i) => i.rede === rede || i.rede === 'geral');
  const nome = AD_NETWORK_LABEL[rede];
  return [
    `Você é especialista em ${nome}. Monte a campanha abaixo, já aprovada pelo dono.`,
    `REGRAS
- Crie tudo PAUSADO. Não ative nem mude a verba sem confirmação.
- Não invente preço, desconto, prazo, link ou resultado. Se faltar algo, pergunte.
- Se uma opção aprovada não existir na plataforma (interesse, palavra, posicionamento), avise e proponha a troca; não troque sozinho.
- Antes de criar, mostre um resumo do que vai fazer e espere o "sim". Explique em linguagem simples, passo a passo.`,
    [`EMPRESA: ${empresa}`, `OBJETIVO: ${brief.objetivo}`, ...brief.detalhes.map(([k, v]) => `${k.toUpperCase()}: ${v}`)].join('\n'),
    `CONFIGURAÇÃO APROVADA (${nome})\n${itens.map((i) => `- ${i.titulo}: ${i.valor}\n  Motivo: ${i.alterado ? 'ajustado pelo dono.' : i.motivo}`).join('\n')}`
  ].join('\n\n');
}
