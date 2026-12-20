import type { RequestDetail } from '@/lib/agents/order-types';
import type { Work } from '../../use-orders';

export type StageState = 'feito' | 'agora' | 'espera';

export interface StagesProps {
  work: Work;
  detail: RequestDetail | null;
}
