import type { ArtTaskView } from '@/lib/agents/art-types';

export interface ArtReadyProps {
  arte: NonNullable<ArtTaskView['arte']>;
  publish?: boolean;
}
