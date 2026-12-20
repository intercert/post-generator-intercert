import type { ReviewPoint } from '@/lib/agents/brand-review-types';
import type { ReviewState } from '../../use-brand-review';

export interface BrandReviewProps {
  state: ReviewState;
  /** A legenda como está na tela agora; decide se uma sugestão ainda pode ser aplicada. */
  caption: string;
  onRun: () => void;
  onApply: (point: ReviewPoint) => void;
}
