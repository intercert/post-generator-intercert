import type { FunnelPieceEdit, FunnelPieceView, FunnelState, FunnelStageInfo } from '@/lib/agents/funnel-types';

export interface CopyButtonProps {
  text: string;
}

export interface PieceCardProps {
  piece: FunnelPieceView;
  estado: FunnelState;
  duracaoDias: number | null;
  stage: FunnelStageInfo | null;
  writing: boolean;
  onWrite: () => void;
  onSave: (edit: FunnelPieceEdit) => Promise<string | null>;
}
