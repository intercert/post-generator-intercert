import type { CalendarEntry } from '@/lib/calendar';
import type { PostView } from '@/lib/post-store';

export interface ViewPostDialogProps {
  entry: CalendarEntry | undefined;
  post: PostView;
  /** Quantos posts o dia tem. */
  ofDay: number;
  onClose: () => void;
}
