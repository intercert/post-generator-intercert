'use client';

import { btn } from '@/styles/agencia';
import type { ApproveButtonProps } from './types';

/** "Aprovar" (ou desfazer). `onApprove` deixa o passo gravar antes o que estiver editado. */
export default function ApproveButton({ approved, disabled, onApprove }: ApproveButtonProps) {
  return (
    <button type="button" className={btn(approved ? 'quiet' : 'primary', 'sm')} disabled={disabled} onClick={() => onApprove(!approved)}>
      {approved ? 'Desfazer aprovação' : 'Aprovar'}
    </button>
  );
}
