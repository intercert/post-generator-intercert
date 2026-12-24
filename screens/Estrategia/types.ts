import type { StrategyListItem, StrategyView } from '@/lib/strategy/types';

export interface StrategyPanelProps {
  /** Avisa qual estratégia está aberta (vazio: nenhuma). */
  onShow: (id: string) => void;
}

export interface SkeletonProps {
  label: string;
}

export interface ErrorCardProps {
  title: string;
  message: string;
  onRetry: () => void;
}

export interface BoardProps {
  estrategia: StrategyView;
  onDelete: () => void;
}

export interface DeleteDialogProps {
  item: StrategyListItem;
  onClose: () => void;
  onConfirm: () => Promise<string | null>;
}
