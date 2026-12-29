import type { CaptureConfig } from '@/lib/capture/types';

export interface ConfigCardProps {
  config: CaptureConfig;
  baseUrl: string | null;
  onSaved: (config: CaptureConfig) => void;
}
