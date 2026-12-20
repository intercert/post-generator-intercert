import type { PostFormat } from '@/lib/formats';
import type { GeneratedPost, Step } from '@/lib/generate/screen-types';

export interface StageProps {
  shown: PostFormat;
  selected: PostFormat;
  current: GeneratedPost | null;
  loading: boolean;
  step: Step;
  stepMessage: string;
  hasSafeArea: boolean;
  showEmpty: boolean;
  outdated: boolean;
}
