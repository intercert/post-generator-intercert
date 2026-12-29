// O que a análise recebe de cada origem. Funções puras.
import { FUNNEL_GOAL_LABEL, type FunnelView } from '@/lib/agents/funnel-types';
import type { StrategyView } from '@/lib/strategy/types';
import type { AdBrief } from './types';

const filled = (rows: [string, string | undefined][]): [string, string][] => rows.filter((r): r is [string, string] => Boolean(r[1]?.trim()));

export function briefOfStrategy({ briefing: b, resumo, camadas }: Pick<StrategyView, 'briefing' | 'resumo' | 'camadas'>): AdBrief {
  return {
    objetivo: b.intencao,
    detalhes: filled([
      ['Produto', b.produto],
      ['Preço', b.preco],
      ['Desconto', b.desconto],
      ['Prazo', b.prazo],
      ['Link', b.link],
      ['Verba de anúncio por mês', b.verba],
      ['Canais de atendimento', b.canais]
    ]),
    resumo: `${resumo} Camadas: ${camadas.map((c) => c.nome).join(', ')}.`
  };
}

export function briefOfFunnel({ briefing: b, resumo }: Pick<FunnelView, 'briefing' | 'resumo'>): AdBrief {
  return {
    objetivo: b.objetivo,
    detalhes: filled([
      ['Meta', FUNNEL_GOAL_LABEL[b.tipo]],
      ['Oferta', b.oferta],
      ['Público', b.publico],
      ['Observações', b.observacoes]
    ]),
    resumo
  };
}
