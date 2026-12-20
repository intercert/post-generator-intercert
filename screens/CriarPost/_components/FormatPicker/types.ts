import type { Brand } from '@/lib/brand';
import type { Network, PostFormat } from '@/lib/formats';
import type { RemoteStatus } from '@/lib/remote-store';

export interface FormatPickerProps {
  network: Network;
  selected: PostFormat;
  brand: Brand;
  brandStatus: RemoteStatus;
  brandConfigured: boolean;
  onFormat: (id: string) => void;
}
