import type { VideoListItem } from '@/lib/video/types';
import type { Draft } from '../../modes';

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

export interface ScriptModeProps {
  draft: Draft;
  onTema: (tema: string) => void;
  onObjetivo: (objetivo: string) => void;
  /** O roteiro aberto (`?id=`); `null` é o formulário de um novo. */
  openId: string | null;
  onOpen: (id: string | null) => void;
}
