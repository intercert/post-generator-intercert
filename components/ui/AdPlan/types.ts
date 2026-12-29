import type { AdBrief, AdItem, AdOrigin, AdPlanView } from '@/lib/ad-plan/types';

export interface AdPlanProps {
  origem: AdOrigin;
  origemId: string;
  brief: AdBrief;
  empresa?: string;
}

export interface PlanViewProps {
  plan: AdPlanView;
  brief: AdBrief;
  empresa: string;
  busy: boolean;
  onItem: (id: string, edit: { valor?: string; aprovado?: boolean }) => void;
  onApproveAll: () => void;
}

export interface ItemCardProps {
  item: AdItem;
  busy: boolean;
  onItem: PlanViewProps['onItem'];
}
