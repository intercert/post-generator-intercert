import type { InboxItem } from '../../inbox-view';

export interface InboxListProps {
  items: InboxItem[];
  /** O item à mostra na conversa. */
  openId: string | null;
  /** Aberto por escolha; sem escolha, o primeiro só aparece aberto no computador. */
  chosen: boolean;
  /** Hora da leitura, base do "há quanto tempo". */
  readAt: number;
  onOpen: (id: string) => void;
}
