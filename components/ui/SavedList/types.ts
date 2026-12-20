export interface SavedEntry {
  id: string;
  titulo: string;
  createdAt: string;
}

export interface SavedListProps {
  title: string;
  /** O que a confirmação explica antes de apagar. */
  warning: string;
  items: SavedEntry[];
  openId: string | null;
  disabled: boolean;
  onOpen: (id: string) => void;
  onDelete: (id: string) => Promise<unknown>;
}
