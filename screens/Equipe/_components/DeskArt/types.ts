import type { Desk } from '@/lib/agents/office';

export interface DeskArtProps {
  desk: Desk;
  selected: boolean;
  onOpen: () => void;
}
