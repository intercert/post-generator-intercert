import type { SuggestionEdit, SuggestionView } from '@/lib/agents/suggestions';
import type { CalendarEntry } from '@/lib/calendar';

export type Load = { month: string; items: SuggestionView[] };

export type Plan = { status: 'idle' } | { status: 'running'; step: number } | { status: 'error'; message: string };

export interface StrategistPanelProps {
  year: number;
  /** 0 a 11. */
  month: number;
  entries: readonly CalendarEntry[];
}

export interface EditDialogProps {
  suggestion: SuggestionView;
  /** Quantos posts o calendário já tem numa data. */
  busy: (date: string) => number;
  onSubmit: (edit: SuggestionEdit) => Promise<string | null>;
  onClose: () => void;
}
