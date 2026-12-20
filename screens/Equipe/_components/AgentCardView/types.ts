import type { AgentCard } from '@/lib/agents/team-view';

export interface AgentCardViewProps {
  agent: AgentCard;
  now: Date;
  selected: boolean;
  onOpen: () => void;
}
