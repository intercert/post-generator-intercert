import type { ResearchRequest } from '@/lib/research/types';

export interface ResearchFormProps {
  creating: boolean;
  error: string | null;
  canCancel: boolean;
  onSubmit: (request: ResearchRequest) => void;
  onCancel: () => void;
}
