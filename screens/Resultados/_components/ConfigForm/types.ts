import type { AdsConfig } from '@/lib/ads/types';

export interface ConfigFormProps {
  config: AdsConfig | null;
  onSaved: () => void;
}
