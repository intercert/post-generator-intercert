// Tipos e listas do parecer do Revisor de marca. Ficam num arquivo à parte, sem nenhum import pesado, porque a tela
// (código do navegador) também os usa e não pode puxar os clientes de IA do servidor.
//
// Regra fixa (AD-8): o Revisor só sugere. Nunca aprova, bloqueia nem publica nada; quem decide é o dono.

export const REVIEW_VERDICTS = ['ok', 'ajustar', 'revisar'] as const;
export type ReviewVerdict = (typeof REVIEW_VERDICTS)[number];

export const POINT_KINDS = ['tom', 'termos', 'portugues', 'promessa', 'hashtags', 'tamanho'] as const;
export type PointKind = (typeof POINT_KINDS)[number];

export const SEVERITIES = ['info', 'atencao', 'grave'] as const;
export type Severity = (typeof SEVERITIES)[number];

export interface ReviewPoint {
  tipo: PointKind;
  gravidade: Severity;
  /** Pedaço do texto do post a que o ponto se refere; vazio quando o ponto vale para o texto todo (ex.: tamanho). */
  trecho: string;
  motivo: string;
  /** Texto que entra no lugar do trecho; nulo quando não há troca simples. */
  sugestao: string | null;
}

/** Como a IA entrou na conferência. `usada: false` quer dizer que só as regras automáticas rodaram. */
export interface ReviewAiInfo {
  usada: boolean;
  provider: string | null;
  model: string | null;
  /** Por que a IA não entrou (sem chave, sem resposta, resposta inútil); nulo quando ela entrou. */
  aviso: string | null;
}

export interface BrandReview {
  veredito: ReviewVerdict;
  pontos: ReviewPoint[];
  /** Resumo em uma ou duas frases, já em português, dizendo também quando a conferência foi parcial. */
  parecer: string;
  ia: ReviewAiInfo;
}

/** O texto do post que o Revisor confere. Tudo em texto simples; `legenda` já leva as hashtags no fim. */
export interface ReviewPost {
  titulo: string;
  legenda: string;
  subtitulo: string;
  eyebrow: string;
  itens: string[];
  cta: string;
  /** Hashtags à parte, se o chamador as tem fora da legenda. Normalmente vazio: elas já estão na legenda. */
  hashtags: string[];
  /** Id do formato (ex.: "instagram-story"); define o limite de caracteres. Vazio usa o do feed do Instagram. */
  formato: string;
}
