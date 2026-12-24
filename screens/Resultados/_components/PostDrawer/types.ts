import type { ReactNode } from 'react';
import type { PostCard } from '@/lib/publishing/media-view';

export interface PostDrawerProps {
  post: PostCard;
  demo: boolean;
  onClose: () => void;
}

export interface StatProps {
  label: string;
  children: ReactNode;
  tone?: 'pop';
}
