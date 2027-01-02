// Contrato do Plano de anúncios (Estratégia e Funil): a IA pesquisa o momento do mercado, diz onde anunciar e como
// configurar, com o motivo de cada escolha. O dono aprova item por item e só então sai o prompt para o agente dele.
// Nada é anunciado pelo sistema. Sem Prisma, Next nem rede aqui: o navegador também usa.
//
// Rotas (protegidas pelo login, tudo por workspaceId):
//   GET   /api/plano-anuncios?origem=&id=                         → { plano: AdPlanView | null }
//   POST  /api/plano-anuncios  { origem, id }                     → { plano }   (keep-alive, IA com busca)
//   PATCH /api/plano-anuncios  { origem, id, item?, todos? }      → { plano }
import type { ResearchSource } from '@/lib/research/types';

export const AD_ORIGINS = ['estrategia', 'funil'] as const;
export type AdOrigin = (typeof AD_ORIGINS)[number];

export const AD_NETWORKS = ['google', 'meta'] as const;
export type AdNetwork = (typeof AD_NETWORKS)[number];
export const AD_NETWORK_LABEL: Record<AdNetwork, string> = { google: 'Google Ads', meta: 'Meta Ads' };

/** Os itens que cada rede precisa ter, na ordem da tela. */
export const AD_FIELDS: Record<AdNetwork, readonly { chave: string; titulo: string }[]> = {
  google: [
    { chave: 'tipo', titulo: 'Tipo de campanha' },
    { chave: 'regiao', titulo: 'Região' },
    { chave: 'palavras', titulo: 'Palavras-chave' },
    { chave: 'negativas', titulo: 'Palavras negativas' },
    { chave: 'idade', titulo: 'Idade' },
    { chave: 'anuncio', titulo: 'Anúncio (títulos e descrições)' },
    { chave: 'verba', titulo: 'Verba, lance e prazo' }
  ],
  meta: [
    { chave: 'objetivo', titulo: 'Objetivo da campanha' },
    { chave: 'regiao', titulo: 'Região' },
    { chave: 'idade', titulo: 'Idade e gênero' },
    { chave: 'interesses', titulo: 'Público e interesses' },
    { chave: 'posicionamentos', titulo: 'Posicionamentos' },
    { chave: 'criativo', titulo: 'Arte e texto' },
    { chave: 'verba', titulo: 'Verba e prazo' }
  ]
};

export const DIVISION_ID = 'geral.divisao';
export const AD_LIMITS = { valor: 1500, motivo: 600, momento: 6, kit: 5 } as const;
/** Os anúncios prontos são itens `kit.N`: aprovados e editados como os outros, e vão juntos no prompt. */
export const isKit = (item: Pick<AdItem, 'id'>) => item.id.startsWith('kit.');

export interface AdItem {
  /** `rede.chave`, ou `geral.divisao`. */
  id: string;
  rede: AdNetwork | 'geral';
  titulo: string;
  valor: string;
  motivo: string;
  aprovado: boolean;
  /** O dono trocou o valor que a IA sugeriu. */
  alterado?: boolean;
}

export interface AdChannel {
  rede: AdNetwork;
  principal: boolean;
  motivo: string;
}

export interface AdPlan {
  momento: { texto: string; fontes: number[] }[];
  fontes: ResearchSource[];
  canais: AdChannel[];
  itens: AdItem[];
  avisos: string[];
}

export interface AdPlanView extends AdPlan {
  origem: AdOrigin;
  origemId: string;
  /** Quando a análise foi feita (ISO). */
  analisadoEm: string;
}

/** O que a análise precisa saber da estratégia ou do funil. */
export interface AdBrief {
  /** O que o dono quer. */
  objetivo: string;
  /** Linhas "rótulo: valor" informadas pelo dono (preço, link, verba...). */
  detalhes: [string, string][];
  /** Resumo do plano que já existe. */
  resumo: string;
}

export interface AdPlanEdit {
  item?: { id: string; valor?: string; aprovado?: boolean };
  todos?: boolean;
}
