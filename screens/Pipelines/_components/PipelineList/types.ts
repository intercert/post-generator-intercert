import type { PipelineView } from '@/lib/pipeline/types';

export type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; itens: PipelineView[] };

export interface CardProps {
  pipeline: PipelineView;
  onRemoved?: () => void;
}

export interface DemoCardProps {
  id: string;
}
