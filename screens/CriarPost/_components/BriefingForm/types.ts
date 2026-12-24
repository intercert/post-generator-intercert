import type { Briefing } from '@/lib/agents/task-types';
import type { BriefingFormat } from '@/lib/agents/order-types';

export interface BriefingFormProps {
  busy: boolean;
  tema: string;
  objetivo: string;
  formato: BriefingFormat | '';
  onTema: (tema: string) => void;
  onObjetivo: (objetivo: string) => void;
  onFormato: (formato: BriefingFormat | '') => void;
  onSubmit: (briefing: Briefing) => Promise<boolean>;
}
