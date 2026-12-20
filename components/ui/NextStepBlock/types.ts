import type { NextStep } from '@/lib/agents/next-step';

export interface NextStepBlockProps {
  step: NextStep;
  onArtDone: () => void;
}
