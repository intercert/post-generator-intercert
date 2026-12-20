import type { Report, ReportMetric, ReportType } from '@/lib/reports';

export interface ReportDocumentProps {
  tipo: ReportType;
}

export interface ReportBodyProps {
  report: Report;
}

export interface FollowersCardProps {
  report: Report;
}

export interface MetricCardProps {
  label: string;
  metric: ReportMetric;
  days: number;
}
