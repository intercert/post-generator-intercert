import type { ResearchListItem } from '@/lib/research/types';

export interface SkeletonProps {
  label: string;
}

export interface ErrorCardProps {
  title: string;
  message: string;
  onRetry: () => void;
}

export interface DeleteDialogProps {
  item: ResearchListItem;
  onClose: () => void;
  onConfirm: () => Promise<string | null>;
}
