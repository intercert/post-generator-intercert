import type { PipelineView } from '@/lib/pipeline/types';

export interface CalendarStepProps {
  pipeline: PipelineView;
  post: PipelineView['postagem'];
}
