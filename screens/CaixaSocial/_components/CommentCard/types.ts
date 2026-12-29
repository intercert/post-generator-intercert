import type { CommentView } from '@/lib/inbox-social/types';

export interface CommentCardProps {
  comment: CommentView;
  onChanged: () => void;
}
