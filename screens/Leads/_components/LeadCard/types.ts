import type { LeadStage, LeadView } from '@/lib/leads/lead-types';

export interface LeadCardProps {
  lead: LeadView;
  hoje: string;
  funnelTitle: string | null;
  busy: boolean;
  dragging: boolean;
  onOpen: () => void;
  onMove: (estagio: LeadStage) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}
