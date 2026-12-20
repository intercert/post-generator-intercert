import type { FunnelStage, FunnelView } from '@/lib/agents/funnel-types';

export interface FunnelGraphicProps {
  funil: FunnelView;
  selected: FunnelStage | null;
  onSelect: (etapa: FunnelStage) => void;
}
