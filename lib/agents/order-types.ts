// Tipos do que o coordenador planeja e do que os agentes entregam num pedido. Ficam à parte, sem nenhum import pesado,
// porque a tela (código do navegador) também os usa. O que vai em `AgentTask.input` e `AgentTask.output` é daqui.
import type { BrandReview } from '@/lib/agents/brand-review-types';
import type { AgentId } from '@/lib/agents/roster';
import type { Briefing, RequestState, TaskKind, TaskState, TaskView } from '@/lib/agents/task-types';

export type BriefingFormat = NonNullable<Briefing['formato']>;
export const BRIEFING_FORMATS: readonly BriefingFormat[] = ['feed', 'carrossel', 'reel', 'story'];

export const BRIEFING_FORMAT_LABEL: Record<BriefingFormat, string> = {
  feed: 'Post de feed',
  carrossel: 'Carrossel',
  reel: 'Reel',
  story: 'Story'
};

/** Quantos posts um pedido de campanha pode ter, no máximo. */
export const MAX_CAMPAIGN_POSTS = 4;

/** Uma tarefa que o coordenador planejou, antes de ir para o banco. */
export interface PlannedTask {
  agent: AgentId;
  kind: TaskKind;
  titulo: string;
  input: PostTaskInput | ReviewTaskInput;
}

/** `AgentTask.input` de uma tarefa `post` (Redator). */
export interface PostTaskInput {
  /** Posição da tarefa no pedido (0, 1, 2...); define a ordem de execução. */
  ordem: number;
  tema: string;
  /** O ângulo deste post dentro de uma campanha; vazio num post avulso. */
  angulo: string;
  formato: BriefingFormat;
  objetivo: string;
  publico?: string;
  prazo?: string;
  observacoes?: string;
  /** Qual post da campanha é este (1 a total). */
  posicao: number;
  total: number;
}

/** `AgentTask.input` de uma tarefa `revisao` (Revisor de marca). */
export interface ReviewTaskInput {
  ordem: number;
  /** Índice da tarefa `post` no plano; vira `postTaskId` quando as tarefas são gravadas. */
  postRef?: number;
  /** A tarefa `post` que este parecer confere. */
  postTaskId?: string;
}

/** `AgentTask.output` de uma tarefa `post`: o rascunho do Redator. A imagem NÃO é gerada aqui (custa caro). */
export interface PostDraft {
  tema: string;
  formato: BriefingFormat;
  /** Id do formato de `lib/formats.ts` (ex.: "instagram-feed-quadrado"). */
  formatoId: string;
  layout: string;
  eyebrow: string;
  /** Pode trazer **frase-chave** entre asteriscos duplos, como em toda a geração. */
  titulo: string;
  subtitulo: string;
  itens: string[];
  cta: string;
  legenda: string;
  hashtags: string[];
  provider: string;
  model: string;
  /** Só no carrossel: a copy de cada slide, da capa à chamada final (3 a 8). */
  slides?: CarouselSlide[];
}

/** O texto de um slide do carrossel. */
export interface CarouselSlide {
  titulo: string;
  texto: string;
}

/** `AgentTask.output` de uma tarefa `revisao`. */
export interface ReviewOutput {
  postTaskId: string;
  review: BrandReview;
}

/** O resumo de um pedido: quantas tarefas em cada estado e o andamento de cada agente. */
export interface AgentProgress {
  agent: AgentId;
  nome: string;
  total: number;
  /** Já entregou (aguardando aprovação ou aprovada). */
  entregues: number;
  naFila: number;
  emAndamento: number;
  falhas: number;
}

export interface RequestSummary {
  total: number;
  porEstado: Record<TaskState, number>;
  porAgente: AgentProgress[];
  /** Quem está trabalhando agora. */
  trabalhando: AgentId[];
  /** Tarefas esperando a decisão do dono. */
  aguardandoVoce: number;
}

/** O que a API devolve de um pedido (sem segredos). */
export interface RequestView {
  id: string;
  titulo: string;
  briefing: Briefing;
  estado: RequestState;
  createdAt: string;
  resumo: RequestSummary;
}

export interface RequestDetail extends RequestView {
  tarefas: TaskView[];
}
