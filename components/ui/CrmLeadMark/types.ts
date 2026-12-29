import type { CrmLead } from '@/lib/leads/crm-lista';

export interface CrmLeadStatusProps {
  lead: CrmLead;
}

export interface CrmLeadAvatarProps extends CrmLeadStatusProps {
  size?: 'md' | 'lg';
}
