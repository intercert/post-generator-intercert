import type { ConversationView } from '@/lib/inbox-social/types';

export interface ConversationCardProps {
  conversation: ConversationView;
  onChanged: () => void;
}
