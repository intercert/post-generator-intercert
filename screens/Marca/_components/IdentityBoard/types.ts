import type { Brand } from '@/lib/brand';
import type { SampleCounts } from '@/lib/samples';

export interface IdentityBoardProps {
  saved: Brand;
  sampleCounts: SampleCounts;
}
