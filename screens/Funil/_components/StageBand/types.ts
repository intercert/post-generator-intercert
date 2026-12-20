import type { FunnelPieceEdit, FunnelState } from '@/lib/agents/funnel-types';
import type { SendBatch, StageGroup } from '@/lib/agents/funnel-view';

export interface StageBandProps {
  group: StageGroup;
  index: number;
  estado: FunnelState;
  duracaoDias: number | null;
  /** O envio desta etapa, para decidir o botão "Enviar". */
  pecasPorEnviar: SendBatch;
  sending: boolean;
  /** Há um envio em andamento em outra faixa. */
  busy: boolean;
  writing: string[];
  onSend: () => void;
  onWrite: (pieceId: string) => void;
  onSave: (edit: FunnelPieceEdit) => Promise<string | null>;
}
