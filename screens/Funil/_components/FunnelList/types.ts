import type { FunnelListItem } from '@/lib/agents/funnel-types';

export interface FunnelListProps {
  funis: FunnelListItem[];
  openId: string | null;
  onOpen: (id: string) => void;
}
