import type { FunnelPieceView, FunnelStage, FunnelView } from '@/lib/agents/funnel-types';
import type { CalendarDay, CalendarWeek } from '@/lib/agents/funnel-detail';

export interface DayCellProps {
  day: CalendarDay;
}

export interface PieceRowProps {
  piece: FunnelPieceView;
}

export interface WeekProps {
  week: CalendarWeek;
}

export interface StageDetailProps {
  funil: FunnelView;
  etapa: FunnelStage;
  onClose: () => void;
}
