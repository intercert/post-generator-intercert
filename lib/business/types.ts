// Ficha do negócio (rota /negocio): o dono preenche uma vez e todas as IAs usam. Tudo opcional, por empresa
// (workspaceId). Puro: o navegador também usa.
//
// Rotas (protegidas pelo login):
//   GET /api/negocio           → { ficha: BusinessProfile }
//   PUT /api/negocio { ficha } → { ficha: BusinessProfile }

export interface BusinessProduct {
  nome: string;
  preco: string;
}

export interface BusinessDiscount {
  descricao: string;
  /** `AAAA-MM-DD`; vazio = sem data para acabar. Vencido não vai para as IAs. */
  validade: string;
}

export interface BusinessQuestion {
  pergunta: string;
  resposta: string;
}

export interface BusinessProfile {
  produtos: BusinessProduct[];
  descontos: BusinessDiscount[];
  site: string;
  canais: string;
  publico: string;
  diferenciais: string;
  duvidas: BusinessQuestion[];
  nuncaDizer: string;
}

export const EMPTY_BUSINESS: BusinessProfile = { produtos: [], descontos: [], site: '', canais: '', publico: '', diferenciais: '', duvidas: [], nuncaDizer: '' };

export const BUSINESS_LIMITS = {
  produtos: 30,
  descontos: 10,
  duvidas: 15,
  nome: 120,
  preco: 60,
  descricao: 200,
  site: 300,
  pergunta: 200,
  resposta: 500,
  texto: 600
} as const;
