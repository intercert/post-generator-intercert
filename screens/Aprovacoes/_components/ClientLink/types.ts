import type { ClientLinkStatus } from '@/lib/agents/client-approval';
import type { InboxItem } from '@/lib/agents/inbox';

export interface ClientBadgeProps {
  status: ClientLinkStatus | null | undefined;
}

export interface ClientLinkProps {
  item: InboxItem;
  /** Chamado depois de criar ou cancelar um link, para a caixa recarregar o selo dos cartões. */
  onChanged: () => void;
}
