import type { UsageDay } from '@/lib/ai/usage-view';

export interface DayChartProps {
  days: readonly UsageDay[];
}
