import type { NetworkId } from '@/lib/formats';
import type { ArtMode } from '@/lib/samples';

export interface MoreOptionsProps {
  networkId: NetworkId;
  artMode: ArtMode;
  hasSamples: boolean;
  onNetwork: (id: NetworkId) => void;
  onArtMode: (mode: ArtMode) => void;
}
