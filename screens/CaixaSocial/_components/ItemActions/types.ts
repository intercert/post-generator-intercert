import type { InboxItem } from '../../inbox-view';

export interface ItemActionsProps {
  item: InboxItem;
  onMarked: () => void;
  onLeadCreated: () => void;
}
