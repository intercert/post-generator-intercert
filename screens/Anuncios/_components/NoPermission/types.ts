import type { AdsReport } from '@/lib/ads/types';

export interface NoPermissionProps {
  report: Extract<AdsReport, { estado: 'sem-permissao' }>;
  onRetry: () => void;
}
