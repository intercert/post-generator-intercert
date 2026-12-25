import type { PieceContent } from '@/lib/products/trail';

export interface PieceListProps {
  pieces: PieceContent[];
  /** A peça cujo roteiro está sendo escrito agora. */
  writingId: string | null;
  busy: boolean;
  onWrite(pieceId: string): void;
}
