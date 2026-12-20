import type { FunnelBrief } from '@/lib/agents/funnel-types';

export interface FieldErrorProps {
  id: string;
  message?: string;
}

export interface BriefFormViewProps {
  creating: boolean;
  error: string | null;
  hasFunnels: boolean;
  onSubmit: (brief: FunnelBrief) => Promise<boolean>;
  onCancel: () => void;
}
