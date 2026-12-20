import type { StepKey, StepsDone } from '@/lib/handoff/onboarding';

export interface NextLinkProps {
  done: StepsDone;
  atual?: StepKey;
}
