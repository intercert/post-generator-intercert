import type { AdsDay } from '@/lib/ads/types';

export interface DailyChartProps {
  dias: AdsDay[];
  moeda: string;
}

export interface BarsProps {
  title: string;
  days: readonly { dia: string; value: number | null }[];
  text: (value: number | null) => string;
}
