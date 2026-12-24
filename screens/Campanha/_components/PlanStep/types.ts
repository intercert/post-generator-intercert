import type { PlanPart } from '@/lib/campaign/steps';

export interface PlanStepProps {
  parte: PlanPart;
  focus: string;
  onShow: (strategyId: string) => void;
}
