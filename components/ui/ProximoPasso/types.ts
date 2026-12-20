import type { StepKey } from '@/lib/handoff/onboarding';

export interface ProximoPassoProps {
  atual: StepKey;
  versao?: string | number;
}
