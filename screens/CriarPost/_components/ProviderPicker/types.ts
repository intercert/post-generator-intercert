import type { Provider } from '@/lib/generate/screen-types';

export interface ProviderPickerProps {
  activeProvider: Provider;
  available: Record<Provider, boolean>;
  onProvider: (provider: Provider) => void;
}
