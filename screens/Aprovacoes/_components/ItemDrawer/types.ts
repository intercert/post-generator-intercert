import type { InboxItem } from '@/lib/agents/inbox';

export type Mode = 'ver' | 'editar' | 'recusar';

export interface ItemDrawerProps {
  item: InboxItem;
  /** Chamado depois de uma decisão gravada, para a caixa recarregar. */
  onDecided: () => void;
  /** Chamado depois de criar ou cancelar o link do cliente (não decide nada), para o selo do cartão atualizar. */
  onClientLinkChanged?: () => void;
  onClose: () => void;
}
