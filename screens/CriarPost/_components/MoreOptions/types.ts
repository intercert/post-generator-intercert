import type { NetworkId } from '@/lib/formats';
import type { ArtMode } from '@/lib/samples';

export interface MoreOptionsProps {
  objetivo: string;
  networkId: NetworkId;
  artMode: ArtMode;
  hasSamples: boolean;
  onObjetivo: (objetivo: string) => void;
  onNetwork: (id: NetworkId) => void;
  onArtMode: (mode: ArtMode) => void;
}
