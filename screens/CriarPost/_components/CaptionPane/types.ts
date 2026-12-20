import type { CopyState, GeneratedPost } from '@/lib/generate/screen-types';

export interface CaptionPaneProps {
  current: GeneratedPost | null;
  loading: boolean;
  /** true quando o post acabou de ser gerado nesta tela; false quando é o post salvo do dia. */
  generatedNow: boolean;
  /** Tom de voz da marca, ou nulo enquanto ela não foi configurada. */
  tone: string | null;
  caption: string;
  copyState: CopyState;
  onCaptionChange: (caption: string) => void;
  onCaptionBlur: () => void;
  onCopy: () => void;
}
