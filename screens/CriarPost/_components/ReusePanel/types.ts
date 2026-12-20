import type { Brand } from '@/lib/brand';
import type { GeneratedPost } from '@/lib/generate/screen-types';

export interface ReusePanelProps {
  current: GeneratedPost;
  brand: Brand;
}
