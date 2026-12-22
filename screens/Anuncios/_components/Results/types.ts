import type { AdsReport } from '@/lib/ads/types';

export interface ResultsProps {
  report: Extract<AdsReport, { estado: 'ok' }>;
}

export interface StatProps {
  label: string;
  value: string;
  note?: string;
}
