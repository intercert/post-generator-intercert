import type { LeadEdit, LeadInput, LeadView } from '@/lib/leads/lead-types';
import type { FunnelsState } from '../../use-leads';

export interface LeadPanelProps {
  /** Ausente = lead novo. */
  lead?: LeadView;
  funnels: FunnelsState;
  onReloadFunnels: () => void;
  onClose: () => void;
  onCreate: (input: LeadInput) => Promise<string | null>;
  onEdit: (id: string, edit: LeadEdit) => Promise<string | null>;
  onRemove: (id: string) => Promise<string | null>;
}
