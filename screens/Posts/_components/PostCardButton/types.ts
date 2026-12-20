import type { PostCard } from '@/lib/publishing/media-view';

export interface PostCardButtonProps {
  post: PostCard;
  selected: boolean;
  onSelect: () => void;
}
