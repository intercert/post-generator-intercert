// O que se guarda do Tráfego pago, das artes da estratégia e da Campanha completa. Sem Prisma: a tela também usa.
import type { TrafficBrief, TrafficResult } from '@/lib/traffic/types';

/** As suposições da calculadora, como o dono as digitou. */
export interface TrafficRates {
  cpc: string;
  taxaContato: string;
  taxaVenda: string;
}

export interface SavedItem {
  id: string;
  createdAt: string;
}

export interface TrafficListItem extends SavedItem {
  titulo: string;
}

export interface TrafficView extends TrafficListItem {
  brief: TrafficBrief;
  data: TrafficResult;
  taxas: TrafficRates | null;
}

export const CAMPAIGN_LINKS = ['pesquisaId', 'estrategiaId', 'roteiroId'] as const;
export type CampaignLinks = Partial<Record<(typeof CAMPAIGN_LINKS)[number], string>>;

export interface CampaignRecord extends SavedItem, CampaignLinks {
  pedido: string;
  comPesquisa: boolean;
}

export interface ArtMeta {
  id: string;
  versao: number;
  titulo: string;
  legenda: string;
  aviso: string;
  fileName: string;
  escolhida: boolean;
}

export const ART_LIMITS = { bytes: 8 * 1024 * 1024, camadas: 20, versoes: 3 } as const;
