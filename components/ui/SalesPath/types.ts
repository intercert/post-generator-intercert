import type { Loss, PathStage, StageNumber } from '@/lib/ad-plan/path';
import type { AdBrief, AdNetwork } from '@/lib/ad-plan/types';

export interface SalesPathProps {
  brief: AdBrief;
  empresa: string;
  /** As redes recomendadas pelo plano, a principal primeiro; vazio enquanto não há plano. */
  redesDoPlano: AdNetwork[];
}

export interface StagePanelProps {
  stage: PathStage;
  position: number;
  numbers: StageNumber[];
  loss: Loss | null;
}

export interface MoneyFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}
