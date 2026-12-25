export interface ProductListProps {
  /** O id do produto aberto, ou null no início. */
  selected: string | null;
  onSelect: () => void;
}
