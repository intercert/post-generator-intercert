import type { UsagePeriod } from '@/lib/ai/usage-view';

export interface AgentDrawerProps {
  id: string;
  period: UsagePeriod;
  onClose: () => void;
}
