import type { AdsRow } from '@/lib/ads/types';

export interface RowsTableProps {
  campanhas: AdsRow[];
  anuncios: AdsRow[];
  /** Código ISO da moeda da conta. */
  moeda: string;
}
