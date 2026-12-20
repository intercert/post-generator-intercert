import type { ReactNode } from 'react';
import type { PipelineStepId, PipelineView } from '@/lib/pipeline/types';

export interface StepCardProps {
  pipeline: PipelineView;
  step: PipelineStepId;
  children: ReactNode;
}
