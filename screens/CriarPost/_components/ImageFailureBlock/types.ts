import type { FailedPostText } from '@/lib/generate/screen-types';

export interface ImageFailureBlockProps {
  texto: FailedPostText;
  onRetry: () => void;
}
