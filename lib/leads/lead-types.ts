// Contrato dos leads (CRM leve). Tipos, rótulos e limites que a tela, a API e a medição do funil compartilham; nada aqui
// importa Prisma, Next nem rede. `LEAD_STAGES` espelha o enum `LeadEstagio` do Prisma (conferido em roster.test.ts).
//
// Regras fixas: tudo por empresa (INV-3); nenhum agente fala com um lead nem muda seu estágio (AD-8): o dono cadastra e
// move. O CRM é só uma ficha leve: não há e-mail em massa, DM automática nem integração com a Meta (decisão do dono).
//
// Rotas (todas protegidas pelo login; quem implementa está entre parênteses):
//   GET    /api/leads?estagio=&funil=       → { leads: LeadView[], resumo: LeadSummary }               (frente dos leads)
//   POST   /api/leads        { lead }       → { lead: LeadView }                                       (frente dos leads)
//   PATCH  /api/leads/[id]   { ...LeadEdit } → { lead: LeadView }  (estágio, notas, próxima ação...)   (frente dos leads)
//   DELETE /api/leads/[id]                  → { ok: true }                                              (frente dos leads)
//   GET    /api/leads/retorno               → { total }  (quantos esperam retorno; o sino)
//   POST   /api/leads/[id]/retorno          → { lead }   (o dono marcou o retorno como feito)
//   POST   /api/leads/[id]/sugestao         → { mensagem, aviso }  (a IA só sugere; nada é enviado)
//   GET    /api/leads/[id]/crm              → { configurado, motivo }
//   POST   /api/leads/[id]/crm  { reenviar? } → { lead }  (só com clique do dono; lib/leads/crm.ts)

export const LEAD_STAGES = ['novo', 'conversando', 'proposta', 'ganho', 'perdido'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_STAGE_LABEL: Record<LeadStage, string> = {
  novo: 'Novo',
  conversando: 'Conversando',
  proposta: 'Proposta enviada',
  ganho: 'Fechou',
  perdido: 'Não fechou'
};

/** De onde o contato veio, nas palavras do dono. */
export const LEAD_ORIGINS = ['manual', 'funil', 'post', 'anuncio', 'link', 'indicacao', 'outro'] as const;
export type LeadOrigin = (typeof LEAD_ORIGINS)[number];

export const LEAD_ORIGIN_LABEL: Record<LeadOrigin, string> = {
  manual: 'Cadastrado por mim',
  funil: 'Um funil',
  post: 'Um post',
  anuncio: 'Um anúncio',
  link: 'Um link meu',
  indicacao: 'Indicação',
  outro: 'Outro'
};

export const isLeadStage = (v: unknown): v is LeadStage => typeof v === 'string' && (LEAD_STAGES as readonly string[]).includes(v);
export const isLeadOrigin = (v: unknown): v is LeadOrigin => typeof v === 'string' && (LEAD_ORIGINS as readonly string[]).includes(v);

export const LEAD_LIMITS = { nome: 120, contato: 160, notas: 2000, proximaAcao: 200, valorMaxCentavos: 1_000_000_000 } as const;

/** O que o dono preenche para cadastrar. Só o nome é obrigatório. */
export interface LeadInput {
  nome: string;
  contato?: string;
  origem: LeadOrigin;
  /** Funil e peça de onde veio, quando a origem é um funil. */
  funnelId?: string;
  pieceId?: string;
  valorCentavos?: number;
  notas?: string;
  proximaAcao?: string;
  /** YYYY-MM-DD */
  proximaData?: string;
  /** Código do link rastreado citado pela pessoa (na mensagem do WhatsApp). O servidor o troca por `linkId`. */
  linkCodigo?: string;
  /** Só o servidor preenche (nunca vem do corpo do pedido). */
  linkId?: string;
}

/** Edição: só o que vier muda; `null` limpa um campo opcional. */
export interface LeadEdit {
  nome?: string;
  contato?: string | null;
  origem?: LeadOrigin;
  funnelId?: string | null;
  pieceId?: string | null;
  estagio?: LeadStage;
  valorCentavos?: number | null;
  notas?: string | null;
  proximaAcao?: string | null;
  proximaData?: string | null;
}

export interface LeadView {
  id: string;
  nome: string;
  contato: string | null;
  origem: LeadOrigin;
  funnelId: string | null;
  pieceId: string | null;
  estagio: LeadStage;
  valorCentavos: number | null;
  notas: string | null;
  proximaAcao: string | null;
  proximaData: string | null;
  /** Link rastreado de origem e a data do aceite no formulário público; ausentes em quem foi cadastrado à mão. */
  linkId?: string | null;
  aceiteEm?: string | null;
  /** Último retorno marcado como feito e envio ao CRM. */
  retornoEm?: string | null;
  crmEnviadoEm?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Contagens por estágio e o total em negociação (soma dos valores de quem ainda não fechou nem perdeu; nulo sem valores). */
export interface LeadSummary {
  total: number;
  porEstagio: Record<LeadStage, number>;
  /** Fechou ÷ (fechou + não fechou), em % inteiro; nulo enquanto ninguém foi decidido ("Sem dado", nunca zero no lugar). */
  taxaDeFechamento: number | null;
  emNegociacaoCentavos: number | null;
  fechadoCentavos: number | null;
}
