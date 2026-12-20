import type { StrategyLayer, StrategyView } from '@/lib/strategy/types';

export interface LayerArtProps {
  estrategia: StrategyView;
  layer: StrategyLayer;
  position: number;
}
