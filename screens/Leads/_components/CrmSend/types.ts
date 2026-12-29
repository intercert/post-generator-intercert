import type { LeadView } from '@/lib/leads/lead-types';

export interface CrmSendProps {
  lead: LeadView;
  disabled: boolean;
  onSent: (lead: LeadView) => void;
}
