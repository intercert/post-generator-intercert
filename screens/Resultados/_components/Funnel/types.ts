import type { AdsNumbers } from '@/lib/ads/types';

export interface FunnelProps {
  totais: AdsNumbers;
}

export interface FunnelRowProps {
  label: string;
  value: number | null;
  max: number;
  detail?: string | null;
}
