import type { AdsReport } from '@/lib/ads/types';

export interface ResultsProps {
  report: Extract<AdsReport, { estado: 'ok' }>;
}
