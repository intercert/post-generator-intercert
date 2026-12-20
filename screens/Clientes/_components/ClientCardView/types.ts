import type { ClientCard } from '@/lib/clients';

export interface ClientCardViewProps {
  client: ClientCard;
  inUse: boolean;
  selected: boolean;
  busy: boolean;
  pendingMemory: number;
  onOpen: () => void;
  onOpenMemory: () => void;
  onWork: () => void;
}
