import type { CalendarEntry } from '@/lib/calendar';

export interface Editing {
  /** Entrada existente (null = dia novo). */
  entry: CalendarEntry | null;
  date: string;
}
