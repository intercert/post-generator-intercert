import type { InboxItem } from '../../inbox-view';
import type { Reply } from '../../use-replies';

export interface ComposerProps {
  item: InboxItem;
  reply: Reply;
  onWrite: (texto: string) => void;
  onAsk: () => void;
  onSend: () => void;
}
