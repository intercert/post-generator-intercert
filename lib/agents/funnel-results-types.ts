// Contrato da MEDIÇÃO do funil: o que a tela recebe de `GET /api/agentes/funil/[id]/resultados`. Só tipos e rótulos, sem
// import pesado (nada de Prisma, Next nem rede), então o navegador também usa.
//
// Regras fixas:
// - Número ausente é "Sem dado" (`null`), nunca zero no lugar. Zero só quando a Meta devolveu zero de verdade.
// - Só se soma o que existe: cada soma diz de quantos posts veio (`comDado`) e de quantos faltou (`semDado`).
// - Os textos são frases fixas escolhidas por faixas (sem IA) e dizem o que os números mostram, nunca a causa.
// - Tudo por empresa (INV-3). Nada aqui publica, escreve ou muda nada (AD-8).
//
// Rotas (protegidas pelo login):
//   GET  /api/agentes/funil/[id]/resultados                      → { resultados: FunnelResults }
//   POST /api/agentes/funil/[id]/vinculo { pecaId, date, slot }  → { peca }   (liga a peça ao post do calendário)
//   POST /api/agentes/funil/[id]/vinculo { pecaId, desligar: true } → { peca } (desliga)
import type { FunnelStage } from '@/lib/agents/funnel-types';
import type { LeadStage } from '@/lib/leads/lead-types';

/** As métricas somadas, com o nome que a Meta usa (as mesmas de `InsightValues`). */
export const RESULT_METRICS = ['reach', 'saved', 'shares', 'likes', 'comments', 'total_interactions'] as const;
export type ResultMetric = (typeof RESULT_METRICS)[number];

/** O nome de cada métrica para o dono. */
export const RESULT_METRIC_LABEL: Record<ResultMetric, string> = {
  reach: 'Alcance',
  saved: 'Salvamentos',
  shares: 'Compartilhamentos',
  likes: 'Curtidas',
  comments: 'Comentários',
  total_interactions: 'Interações'
};

/** A soma de uma métrica nos posts publicados de uma etapa (ou do funil todo). */
export interface MetricSum {
  /** A soma só dos números que existem; nula quando nenhum post tem esse número ("Sem dado"). */
  total: number | null;
  /** Em quantos posts publicados o número existe. */
  comDado: number;
  /** Em quantos posts publicados ele falta (a Meta não devolveu ou o post ainda não foi coletado). */
  semDado: number;
}

/** Em que ponto está uma peça do Instagram, do menos ao mais avançado. */
export type PieceSituation = 'sem-ligacao' | 'ligada-sem-publicacao' | 'publicada-sem-coleta' | 'publicada-com-numeros';

/** O que se sabe de uma peça do Instagram (o cartão da peça usa isto). */
export interface PieceResult {
  pecaId: string;
  situacao: PieceSituation;
  /** O post do calendário a que a peça está ligada. */
  postDate: string | null;
  postSlot: number | null;
  /** Quando a coleta foi feita (ISO); nulo se não há coleta com sucesso. */
  coletadoEm: string | null;
  /** Os números da última coleta com sucesso; cada um pode ser nulo. Nulo se não há coleta. */
  valores: Record<ResultMetric, number | null> | null;
}

/** Quantas peças do Instagram há em cada ponto do caminho. */
export interface PieceFlow {
  /** Peças do Instagram planejadas. */
  planejadas: number;
  /** Já viraram pedido da agência (o texto foi pedido ao Redator). */
  escritas: number;
  /** Ligadas a um post do calendário. */
  ligadas: number;
  /** Ligadas a um post que foi publicado no Instagram pelo painel. */
  publicadas: number;
  /** Publicadas com uma coleta de números bem-sucedida (cada número dela ainda pode ser "Sem dado"). */
  coletadas: number;
}

/** A medição de um conjunto de peças: contagens, somas e a leitura em português. */
export interface ResultBlock {
  pecas: PieceFlow;
  /** Peças de apoio (isca, mensagem, página): não têm post, então não entram na medição. */
  apoio: number;
  metricas: Record<ResultMetric, MetricSum>;
  /** Interações ÷ alcance, em %, só dos posts que têm os dois números; nulo se nenhum tem ("Sem dado"). */
  taxaDeInteracao: number | null;
  /** Posts publicados já coletados cujo alcance a Meta não devolveu (o sinal de que falta a permissão de insights). */
  coletadosSemAlcance: number;
  /** "O que os números dizem": uma ou duas frases fixas, sem IA e sem inventar causa. */
  leitura: string;
}

export interface StageResult extends ResultBlock {
  etapa: FunnelStage;
  /** Uma entrada por peça do Instagram da etapa, na ordem do funil. */
  porPeca: PieceResult[];
}

/** Os leads do funil (tabela `Lead`, cadastrados pelo dono em /leads). */
export interface LeadsResult {
  /** Verdadeiro quando não há leads (ou não deu para ler): a tela mostra "Sem dado". */
  semDado: boolean;
  total: number;
  porEstagio: Record<LeadStage, number>;
  /** Fechou ÷ (fechou + não fechou), em % inteiro; nulo enquanto ninguém foi decidido. */
  taxaDeFechamento: number | null;
  leitura: string;
}

export interface FunnelResults {
  funilId: string;
  /** Uma entrada por etapa, na ordem do funil (atração a relacionamento). */
  etapas: StageResult[];
  /** O funil todo, somado. */
  total: ResultBlock;
  leads: LeadsResult;
  /** Verdadeiro quando algum post publicado foi coletado sem alcance: a conta provavelmente não liberou os insights. */
  faltaPermissao: boolean;
  /** Quando a conta ainda não liberou os insights, a explicação para o dono; nulo quando não se aplica. */
  explicacaoPermissao: string | null;
}

/** A explicação fixa para o dono quando o alcance e outros números vêm vazios. */
export const INSIGHTS_PERMISSION_TEXT =
  'A conta ainda não liberou o alcance (falta a permissão de insights da Meta, instagram_manage_insights). Sem ela, alcance e salvamentos costumam aparecer como "Sem dado". Curtidas e comentários podem aparecer mesmo assim.';

// ---- Rotas de vínculo -----------------------------------------------------------------------------------------------

/** O corpo de `POST …/vinculo` depois de validado: ligar a um post ou desligar. */
export type LinkRequest = { pecaId: string; post: { date: string; slot: number } | null };
