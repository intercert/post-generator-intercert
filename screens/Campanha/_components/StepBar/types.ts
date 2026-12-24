import type { ReactNode } from 'react';
import type { CampaignStep } from '@/lib/campaign/steps';

export interface StepBarProps {
  passo: CampaignStep;
  /** A estratégia em que se está trabalhando; vazio quando nenhuma. */
  focus: string;
  children: ReactNode;
}
