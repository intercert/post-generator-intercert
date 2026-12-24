import type { PeriodId } from '@/lib/account-view';

export interface ExportDialogProps {
  /** O período escolhido na tela, para o relatório dele. */
  period: PeriodId;
  onClose: () => void;
}
