import type { InboxItem } from '../../inbox-view';
import type { Reply } from '../../use-replies';

export interface ThreadProps {
  item: InboxItem;
  reply: Reply;
  onWrite: (texto: string) => void;
  onAsk: () => void;
  onSend: () => void;
  onBack: () => void;
  /** Marcou ou desmarcou "não precisa responder". */
  onMarked: () => void;
  onLeadCreated: () => void;
}
