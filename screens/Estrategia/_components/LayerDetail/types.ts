import type { ReactNode } from 'react';
import type { StrategyLayer, StrategyView } from '@/lib/strategy/types';

export interface FactProps {
  term: string;
  children: ReactNode;
}

export interface SectionProps {
  title: string;
  children: ReactNode;
}

export interface LayerDetailProps {
  estrategia: StrategyView;
  layer: StrategyLayer;
  position: number;
}
