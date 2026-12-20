export interface PublicationPlanProps {
  /** O horário do plano, no formato do campo de data e hora (`2026-12-18T12:00`). */
  original: string;
  /** O horário que está no campo agora. */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}
