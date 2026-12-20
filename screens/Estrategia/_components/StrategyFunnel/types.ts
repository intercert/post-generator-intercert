import type { StrategyView } from '@/lib/strategy/types';

export interface StrategyFunnelProps {
  estrategia: StrategyView;
  selected: number | null;
  onSelect: (indice: number) => void;
}
