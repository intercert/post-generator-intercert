import type { LeadView } from '@/lib/leads/lead-types';

export interface FollowUpProps {
  lead: LeadView;
  disabled: boolean;
  /** O retorno foi marcado como feito; recebe a ficha gravada. */
  onDone: (lead: LeadView) => void;
}
