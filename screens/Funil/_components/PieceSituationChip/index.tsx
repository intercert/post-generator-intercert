'use client';

import { pieceSituation } from '@/lib/agents/funnel-art';
import { usePieceEntry } from '@/screens/Funil/piece-work-store';
import { CHIP, CHIP_TONE } from '@/screens/Funil/ui';
import type { PieceSituationChipProps } from './types';

/** A situação da peça (a pílula do cartão). */
export default function PieceSituationChip({ pieceId, requestId }: PieceSituationChipProps) {
  const entry = usePieceEntry(pieceId);
  const work = entry?.work?.requestId === requestId ? entry.work : null;
  const { tone, text } = pieceSituation(requestId !== null, work);
  return <span className={`${CHIP} ${CHIP_TONE[tone]}`}>{text}</span>;
}
