// Tipos que as etapas da geração do post trocam entre si.
import { type LayoutKind } from '@/lib/brand';

/** O que o usuário pediu para este post: tema, direcionamento do calendário e data de publicação. */
export interface PostRequest {
  topic: string;
  objetivo: string;
  detalhes: string;
  /** Data de publicação em texto legível, ou vazio. */
  dataPost: string;
}

export const IMAGE_SPEC_KEYS = ['subject', 'scene', 'lighting', 'camera', 'composition', 'mood'] as const;
export type ImageSpecKey = (typeof IMAGE_SPEC_KEYS)[number];

export interface PostContent {
  layout: LayoutKind;
  eyebrow: string;
  /** Pode trazer **frase-chave** entre asteriscos duplos, que a arte destaca. */
  titulo: string;
  subtitulo: string;
  itens: string[];
  cta: string;
  legenda: string;
  image_prompt: string;
  /** Detalhes da cena em inglês; o que faltar fica de fora do JSON da imagem. */
  image_spec: Record<ImageSpecKey, string>;
}

/** Resumo dos últimos posts gerados, para a IA não repetir layout, cena e título. */
export interface RecentPost {
  layout: string;
  titulo: string;
  cena: string;
}

/** O que muda de um post para o outro: enquadramento sorteado e posts recentes. */
export interface Variety {
  framing: string;
  recent: RecentPost[];
}

export interface ImageResult {
  url: string;
  provider: string;
  prompt: string;
  /** Pacote estruturado para reaproveitar em outra IA de imagem. */
  json: Record<string, unknown>;
  /** Preenchido quando a imagem real não pôde ser gerada. */
  warning?: string;
}

export interface FullArt {
  /** Arte pronta (data URL). */
  url: string;
  provider: string;
  prompt: string;
  refCount: number;
  refNames: string[];
  /** Preenchido quando a arte saiu, mas o texto não pôde ser conferido. */
  warning?: string;
}
