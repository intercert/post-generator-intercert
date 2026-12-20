import type { Slot } from '@/lib/calendar';

export interface PublishBlockProps {
  date: string;
  slot: Slot;
  formatId: string;
  caption: string;
}
