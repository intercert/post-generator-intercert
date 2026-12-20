import type { RequestDetail, RequestView } from '@/lib/agents/order-types';
import type { Work } from '../../use-orders';

export interface ProgressProps {
  pedido: RequestView;
}

export interface RequestCardProps {
  pedido: RequestView;
  detail: RequestDetail | null;
  open: boolean;
  work: Work | null;
  onToggle: () => void;
  onExecute: (refazer: boolean) => void;
  onCancel: () => void;
}
