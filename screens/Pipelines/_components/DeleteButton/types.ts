import type { PipelineView } from '@/lib/pipeline/types';

export interface DeleteButtonProps {
  pipeline: PipelineView;
  /** Chamado depois que o servidor confirmou a exclusão. */
  onDeleted?: () => void;
}
