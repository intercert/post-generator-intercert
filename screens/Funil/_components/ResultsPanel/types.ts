import type { LeadsResult, ResultBlock } from '@/lib/agents/funnel-results-types';

export interface BlockProps {
  block: ResultBlock;
  title: string;
  hint?: string;
  index?: number;
}

export interface LeadsProps {
  leads: LeadsResult;
  funnelId: string;
}
