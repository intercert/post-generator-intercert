import type { MetricBlock, PeriodId } from '@/lib/account-view';

export interface KpiCardProps {
  label: string;
  block: MetricBlock;
  days: number;
}

export interface ActivityKpiProps {
  label: string;
  total: number | null;
  deltaPercent: number | null;
  note: string;
}

export interface RealOverviewProps {
  period: PeriodId;
}
