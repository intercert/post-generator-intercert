import type { AgentId } from '@/lib/agents/roster';
import type { AgentCard } from '@/lib/agents/team-view';

export interface OfficeViewProps {
  agents: AgentCard[];
  selected: string | null;
  onOpen: (id: AgentId) => void;
}
