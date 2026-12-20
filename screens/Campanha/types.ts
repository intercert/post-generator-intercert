import type { ReactNode } from 'react';
import type { StepId, StepState } from '@/lib/campaign/sequence';
import type { StrategyView } from '@/lib/strategy/types';

export interface StepCardProps<T extends { id: string }> {
  id: StepId;
  state: StepState<T>;
  busy: boolean;
  children: (value: T) => ReactNode;
}

export interface ProductionProps {
  estrategia: StrategyView;
}

export interface AdsProps {
  estrategia: StrategyView;
}
