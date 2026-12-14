import type { LayoutKind } from '@/lib/brand';
import type { PostFormat } from '@/lib/formats';
import type { ArtMode } from '@/lib/samples';

export type Provider = 'openai' | 'gemini' | 'claude';
export type Step = 'idle' | 'texto' | 'arte';
export type CopyState = 'idle' | 'copied' | 'failed';

export interface GeneratedPost {
  titulo: string;
  usedProvider: string;
  imageUrl: string;
  fileName: string;
  format: PostFormat;
  layout: LayoutKind;
  imageProvider: string;
  imageWarning: string;
  /** Aviso sobre o modo da arte (caiu para o template, ou texto não conferido). Vazio se está tudo certo. */
  modoAviso: string;
  /** Modo que de fato fez a arte. */
  modo: ArtMode;
  imagePrompt: string;
  imageJson: string;
  postPrompt: string;
  postJson: string;
  brandJson: string;
}
