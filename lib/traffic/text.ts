// O plano em texto simples, para copiar e baixar.
import { estimateRows, type Assumptions, type Estimate } from './calc';
import type { TrafficAd, TrafficBrief, TrafficPlan } from './types';

export const adText = (a: TrafficAd) => `Título: ${a.titulo}\nTexto: ${a.texto}\nChamada: ${a.chamada}\nIdeia de arte: ${a.arte}`;

export function planText(brief: TrafficBrief, plan: TrafficPlan, numbers: { estimate: Estimate; assumptions: Assumptions } | null): string {
  const block = (title: string, lines: string[]) => (lines.length ? `${title}\n${lines.join('\n')}` : '');
  return [
    `PLANO DE TRÁFEGO PAGO: ${brief.anunciar} (${brief.regiao})`,
    numbers
      ? block('CALCULADORA (estimativas)', [
          `Suposições: custo por clique R$ ${numbers.assumptions.cpc.toLocaleString('pt-BR')}; ${numbers.assumptions.taxaContato}% dos cliques viram contato; ${numbers.assumptions.taxaVenda}% dos contatos compram.`,
          ...estimateRows(numbers.estimate, brief.margem).map(([k, v]) => `${k}: ${v}`)
        ])
      : '',
    block('OBJETIVO', [plan.objetivo]),
    block('PÚBLICOS', plan.publicos.map((p) => `- ${p.nome}: ${p.descricao}`)),
    block('ANÚNCIOS', plan.anuncios.map((a, i) => `Variação ${i + 1}\n${adText(a)}\n`)),
    block('DIVISÃO DA VERBA', plan.divisao.map((d) => `- ${d.percentual}% ${d.item}: ${d.motivo}`)),
    block('O QUE ACOMPANHAR', plan.acompanhar.map((x) => `- ${x}`)),
    block('PASSO A PASSO NO GERENCIADOR DE ANÚNCIOS', plan.passos.map((x, i) => `${i + 1}. ${x}`)),
    block('AVISOS', plan.avisos.map((x) => `- ${x}`))
  ]
    .filter(Boolean)
    .join('\n\n');
}
