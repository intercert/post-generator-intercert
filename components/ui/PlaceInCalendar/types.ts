import type { Slot } from '@/lib/calendar';
import type { DayDraft } from '@/lib/handoff/planning';

export interface PlaceInCalendarProps {
  draft: DayDraft;
  /** Salva a arte e a legenda no dia criado; devolve a mensagem de erro, ou null. */
  attachPost?: (date: string, slot: Slot) => Promise<string | null>;
}
