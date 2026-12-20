import type { StrategyBrief } from '@/lib/strategy/types';

export interface BriefFormViewProps {
  creating: boolean;
  error: string | null;
  canCancel: boolean;
  onSubmit: (brief: StrategyBrief) => void;
  onCancel: () => void;
}
