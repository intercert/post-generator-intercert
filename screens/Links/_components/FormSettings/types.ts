import type { CaptureConfig } from '@/lib/capture/types';

export interface FormSettingsProps {
  config: CaptureConfig;
  onSaved: (config: CaptureConfig) => void;
}
