import type { CalendarEntry } from '@/lib/calendar';
import type { PostView } from '@/lib/post-store';

export interface EntryCardProps {
  entry: CalendarEntry;
  /** Quantos posts o dia tem. */
  ofDay: number;
  today: string;
  post: PostView | undefined;
  /** O primeiro post do dia que veio no endereço: fica destacado. */
  wanted: boolean;
  onEdit: (entry: CalendarEntry) => void;
  onView: (key: string) => void;
}
