import type { PeriodId } from '@/lib/account-view';
import type { AnalysisView, Fact } from '@/lib/agents/analyst-types';

export interface AnalystCardProps {
  period: PeriodId;
}

export interface FactRowProps {
  fact: Fact;
}

export interface FactsProps {
  fatos: readonly Fact[];
  open: boolean;
}

export interface MissingNoteProps {
  fatos: readonly Fact[];
}

export interface ResultProps {
  analise: AnalysisView;
  outdated: boolean;
}
