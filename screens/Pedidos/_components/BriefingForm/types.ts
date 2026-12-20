import type { BriefingFormat } from '@/lib/agents/order-types';
import type { Briefing } from '@/lib/agents/task-types';

export interface Values {
  objetivo: string;
  tema: string;
  formato: BriefingFormat | '';
  publico: string;
  prazo: string;
  observacoes: string;
}

export interface BriefingFormProps {
  busy: boolean;
  onSubmit: (briefing: Briefing) => Promise<boolean>;
}
