import type { ReactNode } from 'react';
import type { PostCard } from '@/lib/publishing/media-view';

export interface PostsPanelProps {
  posts: readonly PostCard[];
  headline: ReactNode;
  top?: ReactNode;
  initialSelectedId?: string | null;
  /** Modo de exemplo: os posts não são da empresa. */
  demo?: boolean;
  /** O que dizer quando não há publicação nenhuma no período. */
  emptyNote?: ReactNode;
}
