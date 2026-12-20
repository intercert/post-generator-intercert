import type { ArtMode } from '@/lib/samples';

export interface ArtModePickerProps {
  artMode: ArtMode;
  hasSamples: boolean;
  onArtMode: (mode: ArtMode) => void;
}
