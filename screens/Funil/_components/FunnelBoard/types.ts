import type { FunnelPieceEdit, FunnelStage, FunnelView } from '@/lib/agents/funnel-types';
import type { Notice } from '@/screens/Funil/use-funnels';

export interface FunnelBoardProps {
  funil: FunnelView;
  sending: FunnelStage | 'todas' | null;
  writing: string[];
  archiving: boolean;
  notice: Notice | null;
  onDismissNotice: () => void;
  onSend: (etapa?: FunnelStage) => void;
  onWrite: (pieceId: string) => void;
  onSave: (edit: FunnelPieceEdit) => Promise<string | null>;
  onArchive: () => void;
}
