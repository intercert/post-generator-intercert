// Contrato do Tráfego pago (rota /trafego). O app só calcula e planeja: nada é anunciado.
//   POST /api/trafego  TrafficBrief → { plano: TrafficPlan, origem: 'ia' | 'modelo', id? }   (keep-alive, IA; o plano fica salvo)
//   GET /api/trafego/salvos, GET e DELETE /api/trafego/salvos/[id] (lib/saved/types.ts)

export const TRAFFIC_LIMITS = { anunciar: 300, regiao: 120, texto: 600, itens: 8, valorMax: 10_000_000, anuncios: 3 } as const;

export interface TrafficBrief {
  anunciar: string;
  /** Verba por mês, em reais. */
  verba: number;
  preco: number;
  /** Margem de lucro em % do preço; opcional. */
  margem?: number;
  regiao: string;
}

export interface TrafficAd {
  titulo: string;
  texto: string;
  chamada: string;
  arte: string;
}

export interface TrafficPlan {
  objetivo: string;
  publicos: { nome: string; descricao: string }[];
  anuncios: TrafficAd[];
  divisao: { item: string; percentual: number; motivo: string }[];
  acompanhar: string[];
  passos: string[];
  avisos: string[];
}

export interface TrafficResult {
  plano: TrafficPlan;
  origem: 'ia' | 'modelo';
}
