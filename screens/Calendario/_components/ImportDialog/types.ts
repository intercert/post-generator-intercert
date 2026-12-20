import type { CalendarEntry } from '@/lib/calendar';

export interface ImportDialogProps {
  defaultYear: number;
  existingKeys: Set<string>;
  onImport: (entries: CalendarEntry[]) => void;
  onClose: () => void;
}
