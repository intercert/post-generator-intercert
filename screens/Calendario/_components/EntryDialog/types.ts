import type { CalendarEntry } from '@/lib/calendar';
import type { EntryRef } from '@/hooks/use-calendar';
import type { Editing } from '../../types';

export interface EntryDialogProps {
  editing: Editing;
  /** Posts que já existem numa data. */
  entriesOn: (date: string) => CalendarEntry[];
  hasPost: boolean;
  onViewPost: (entry: CalendarEntry) => void;
  /** Devolvem a mensagem de erro, para a janela mostrar. */
  onSave: (entry: CalendarEntry, previous: EntryRef | undefined, generate: boolean) => Promise<string | void>;
  onDelete: (entry: CalendarEntry) => Promise<string | void>;
  onClose: () => void;
}
