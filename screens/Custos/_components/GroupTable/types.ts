import type { UsageGroup } from '@/lib/ai/usage-view';

export interface GroupTableProps {
  rows: readonly UsageGroup[];
  first: string;
}
