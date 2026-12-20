import type { CalendarEntry } from '@/lib/calendar';

export interface DayCardProps {
  entry: CalendarEntry;
  otherEntry: CalendarEntry | undefined;
  topic: string;
  onTopic: (topic: string) => void;
}
