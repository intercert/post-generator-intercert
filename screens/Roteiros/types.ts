import type { VideoListItem } from '@/lib/video/types';

export interface SkeletonProps {
  label: string;
}

export interface ErrorCardProps {
  title: string;
  message: string;
  onRetry: () => void;
}

export interface DeleteDialogProps {
  item: VideoListItem;
  onClose: () => void;
  onConfirm: () => Promise<string | null>;
}
