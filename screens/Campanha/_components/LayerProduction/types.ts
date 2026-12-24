import type { StrategyLayer, StrategyView } from '@/lib/strategy/types';

export interface LayerProductionProps {
  estrategia: StrategyView;
  layer: StrategyLayer;
  position: number;
}
