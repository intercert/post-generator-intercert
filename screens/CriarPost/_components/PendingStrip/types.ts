import type { CalendarEntry } from '@/lib/calendar';

export interface PendingStripProps {
  pending: CalendarEntry[];
  today: string;
}
