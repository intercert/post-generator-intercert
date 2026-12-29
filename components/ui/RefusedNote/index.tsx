'use client';

import type { RefusedNoteProps } from './types';

/** Aviso quando o token foi recusado (INV-6): os números antigos continuam, mas não atualizam. */
export default function RefusedNote({ estado }: RefusedNoteProps) {
  if (estado !== 'vencida' && estado !== 'revogada') return null;
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 border border-dashed border-line-strong rounded-[14px] bg-surface text-muted text-[0.8125rem] [@media(max-width:639px)]:grid [@media(max-width:639px)]:grid-cols-[auto_minmax(0,1fr)] [@media(max-width:639px)]:items-start [@media(max-width:639px)]:gap-x-2.5 [@media(max-width:639px)]:gap-y-1.5"
      role="alert"
    >
      <span className="flex-none h-2 w-2 rounded-full bg-sched [@media(max-width:639px)]:mt-1.5" aria-hidden="true" />
      <span>
        <strong className="text-ink font-semibold">A conta do Instagram está {estado}.</strong> Os números abaixo são da última coleta; reconecte em Ajustes &gt; Instagram para atualizar.
      </span>
    </div>
  );
}
