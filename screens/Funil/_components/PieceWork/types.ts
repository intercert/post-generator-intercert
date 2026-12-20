import type { PieceWork as Work } from '@/lib/agents/funnel-art';

export interface CopyProps {
  work: Work;
}

export interface PieceWorkProps {
  pieceId: string;
  requestId: string | null;
  canSend: boolean;
}
