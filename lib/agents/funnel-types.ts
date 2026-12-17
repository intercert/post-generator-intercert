// Contrato do fazedor de funil (Arquiteto de funil). Tipos, rótulos e limites que a tela, a API e o agente compartilham;
// nada aqui importa Prisma, Next nem rede, então o navegador também usa. Os valores de `FUNNEL_STATES` espelham o enum
// `FunilEstado` do Prisma (conferido em roster.test.ts).
//
// Regras fixas:
// - AD-8: o funil só PLANEJA. Nenhuma peça é publicada, agendada nem escrita sem o dono: o funil nasce `rascunho` com uma
//   tarefa `funil` esperando na caixa de Aprovações, e enviar peças à agência é um clique do dono (`/enviar`).
// - INV-3: tudo é por empresa (`workspaceId`).
// - A IA entra só pela tarefa `funil-marketing` (lib/ai/complete.ts) e o que ela devolve é validado: na dúvida vale o
//   modelo determinístico por objetivo.
//
// Rotas (todas protegidas pelo login; quem implementa está entre parênteses):
//   GET    /api/agentes/funil                         → { funis: FunnelListItem[] }                       (frente do núcleo)
//   POST   /api/agentes/funil        { briefing }     → { funil: FunnelView, tarefaId }  (keep-alive, IA)  (frente do núcleo)
//   GET    /api/agentes/funil/[id]                    → { funil: FunnelView }                             (frente do núcleo)
//   PATCH  /api/agentes/funil/[id]   { titulo?, pecas?: FunnelPieceEdit[] } → { funil }                   (frente do núcleo)
//   POST   /api/agentes/funil/[id]/arquivar           → { funil }                                         (frente do núcleo)
//   POST   /api/agentes/funil/[id]/enviar { pecaIds?, etapa? } → { requestId, enviadas }                  (frente de envio)
//   POST   /api/agentes/funil/[id]/pecas/[pecaId]/texto → { peca: FunnelPieceView } (keep-alive, IA)      (frente de envio)
// Erros esperados são `ApiError` em português; nenhuma resposta traz chave, token nem prompt.

/** As quatro etapas da jornada, do desconhecido ao cliente fiel. */
export const FUNNEL_STAGES = ['atracao', 'interesse', 'decisao', 'relacionamento'] as const;
export type FunnelStage = (typeof FUNNEL_STAGES)[number];

export const FUNNEL_STAGE_LABEL: Record<FunnelStage, string> = {
  atracao: 'Atração',
  interesse: 'Interesse',
  decisao: 'Decisão',
  relacionamento: 'Relacionamento'
};

/** O que cada etapa faz, em uma frase para o dono (a tela usa como legenda). */
export const FUNNEL_STAGE_HINT: Record<FunnelStage, string> = {
  atracao: 'Quem não conhece a empresa descobre que ela existe.',
  interesse: 'Quem já viu passa a confiar e quer saber mais.',
  decisao: 'Quem está pronto recebe o convite para agir.',
  relacionamento: 'Quem já comprou continua perto e volta a comprar.'
};

/** Objetivo do funil: muda a oferta de cada etapa e a métrica que importa. */
export const FUNNEL_GOALS = ['leads', 'vendas', 'agendamentos', 'autoridade'] as const;
export type FunnelGoal = (typeof FUNNEL_GOALS)[number];

export const FUNNEL_GOAL_LABEL: Record<FunnelGoal, string> = {
  leads: 'Captar contatos',
  vendas: 'Vender',
  agendamentos: 'Agendar conversas',
  autoridade: 'Ganhar autoridade'
};

/** Quantos posts por semana cada ritmo pede. */
export const FUNNEL_PACES = ['leve', 'normal', 'intenso'] as const;
export type FunnelPace = (typeof FUNNEL_PACES)[number];
export const FUNNEL_PACE_LABEL: Record<FunnelPace, string> = { leve: 'Leve (2 por semana)', normal: 'Normal (3 por semana)', intenso: 'Intenso (5 por semana)' };
export const FUNNEL_PACE_PER_WEEK: Record<FunnelPace, number> = { leve: 2, normal: 3, intenso: 5 };

/** Peças do Instagram (viram Pedidos para o Redator e o Diretor de arte) e peças de apoio (só texto). */
export const INSTAGRAM_PIECE_KINDS = ['feed', 'carrossel', 'reel', 'story'] as const;
export const SUPPORT_PIECE_KINDS = ['isca', 'mensagem', 'pagina'] as const;
export const PIECE_KINDS = [...INSTAGRAM_PIECE_KINDS, ...SUPPORT_PIECE_KINDS] as const;
export type PieceKind = (typeof PIECE_KINDS)[number];
export type InstagramPieceKind = (typeof INSTAGRAM_PIECE_KINDS)[number];
export type SupportPieceKind = (typeof SUPPORT_PIECE_KINDS)[number];

export const PIECE_KIND_LABEL: Record<PieceKind, string> = {
  feed: 'Post de feed',
  carrossel: 'Carrossel',
  reel: 'Reel',
  story: 'Story',
  isca: 'Isca digital',
  mensagem: 'Mensagem (DM ou WhatsApp)',
  pagina: 'Página de captura'
};

export const isInstagramPiece = (kind: string): kind is InstagramPieceKind => (INSTAGRAM_PIECE_KINDS as readonly string[]).includes(kind);
export const isSupportPiece = (kind: string): kind is SupportPieceKind => (SUPPORT_PIECE_KINDS as readonly string[]).includes(kind);
export const isFunnelStage = (v: unknown): v is FunnelStage => typeof v === 'string' && (FUNNEL_STAGES as readonly string[]).includes(v);
export const isPieceKind = (v: unknown): v is PieceKind => typeof v === 'string' && (PIECE_KINDS as readonly string[]).includes(v);

export const FUNNEL_STATES = ['rascunho', 'aprovado', 'arquivado'] as const;
export type FunnelState = (typeof FUNNEL_STATES)[number];
export const FUNNEL_STATE_LABEL: Record<FunnelState, string> = { rascunho: 'Aguardando você', aprovado: 'Aprovado', arquivado: 'Arquivado' };

/** Limites: mantêm o prompt, o custo e a tela dentro do razoável. */
export const FUNNEL_LIMITS = {
  objetivo: 300,
  oferta: 300,
  publico: 300,
  observacoes: 1000,
  titulo: 200,
  tema: 500,
  cta: 200,
  texto: 4000,
  resumo: 1200,
  etapaCampo: 300
} as const;

export const FUNNEL_DAYS = { min: 7, max: 60, padrao: 30 } as const;
/** Peças de um funil, no máximo (todas as etapas somadas). */
export const MAX_FUNNEL_PIECES = 24;
/** Quantas peças do Instagram o envio manda de uma vez para a agência (cada uma vira texto e revisão). */
export const MAX_SEND_PIECES = 12;

/** O pedido do dono. Só o objetivo e a oferta são obrigatórios; o resto tem padrão. */
export interface FunnelBrief {
  /** O que o funil deve conseguir, nas palavras do dono. */
  objetivo: string;
  tipo: FunnelGoal;
  /** O que a empresa oferece no fim do funil (produto, serviço, consulta, material). */
  oferta: string;
  publico?: string;
  /** De 7 a 60 dias. */
  duracaoDias: number;
  ritmo: FunnelPace;
  observacoes?: string;
}

/** Uma etapa do funil: o que ela busca, o que dizer e como saber se funcionou. */
export interface FunnelStageInfo {
  etapa: FunnelStage;
  objetivo: string;
  mensagem: string;
  /** A métrica que mostra se a etapa funciona (texto, ex.: "Alcance e novos seguidores"). */
  metrica: string;
  /** Dias do funil que a etapa ocupa, de 1 até `duracaoDias` (inclusive). */
  diaInicio: number;
  diaFim: number;
}

/** Uma peça antes de ir ao banco. */
export interface FunnelPieceInput {
  etapa: FunnelStage;
  tipo: PieceKind;
  titulo: string;
  tema: string;
  cta: string;
  dia: number;
}

/** O que o Arquiteto de funil devolve (IA validada ou modelo determinístico). */
export interface FunnelPlan {
  titulo: string;
  resumo: string;
  etapas: FunnelStageInfo[];
  pecas: FunnelPieceInput[];
  /** Avisos curtos para o dono (ex.: "A IA falhou; este é o modelo padrão"). Vazio quando não há. */
  avisos: string[];
}

export interface FunnelPieceView extends FunnelPieceInput {
  id: string;
  ordem: number;
  /** O texto escrito para uma peça de apoio; nulo até pedirem. */
  texto: string | null;
  /** O pedido criado a partir da peça; nulo enquanto não foi enviada à agência. */
  requestId: string | null;
  /** O post do calendário que nasceu da peça (dia YYYY-MM-DD e posição); nulos até o dono ligar. Serve para medir o funil. */
  postDate: string | null;
  postSlot: number | null;
}

export interface FunnelView {
  id: string;
  titulo: string;
  estado: FunnelState;
  briefing: FunnelBrief;
  resumo: string;
  etapas: FunnelStageInfo[];
  pecas: FunnelPieceView[];
  /** A tarefa `funil` da caixa de Aprovações; nulo se já foi decidida e limpa. */
  taskId: string | null;
  /** Dia (YYYY-MM-DD) em que o funil começa; nulo até o dono escolher. O "dia N" de cada peça conta a partir dele. */
  inicio: string | null;
  createdAt: string;
}

export interface FunnelListItem {
  id: string;
  titulo: string;
  estado: FunnelState;
  totalPecas: number;
  /** Peças do Instagram que já viraram pedido. */
  enviadas: number;
  createdAt: string;
}

/** Edição de uma peça pelo dono (campos que não vierem ficam como estão). */
export interface FunnelPieceEdit {
  id: string;
  titulo?: string;
  tema?: string;
  cta?: string;
  dia?: number;
}

/** `AgentTask.input` e `output` de uma tarefa `funil`. O funil em si fica nas tabelas; a tarefa só aponta para ele. */
export interface FunnelTaskOutput {
  funnelId: string;
}
