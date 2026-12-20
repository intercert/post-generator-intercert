import type { DayTarget, Occupancy } from '@/lib/post-day';

export interface TargetPickerProps {
  /** Null enquanto o calendário não carregou. */
  target: DayTarget | null;
  occupancy: Occupancy;
  today: string;
  status: 'loading' | 'ready' | 'error';
  disabled: boolean;
  onChange: (target: DayTarget) => void;
}
