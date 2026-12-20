'use client';

import { STEP_LABEL, stepStates, type StepState } from '@/lib/pipeline-screen';
import { cn } from '@/lib/utils';
import type { StepsProps } from './types';

const DOT_TONE: Record<StepState, string> = {
  aprovado: 'border-ok bg-ok-wash text-ok',
  atual: 'border-accent bg-accent text-on-accent',
  pendente: 'border-line-strong bg-transparent text-muted'
};

/** Os cinco passos em fila: aprovado (✓), atual e pendente. O estado também vai no texto para leitores de tela. */
export default function Steps({ aprovados }: StepsProps) {
  return (
    <ol className="grid grid-cols-5 gap-1 m-0 p-0 list-none" aria-label="Passos">
      {stepStates(aprovados).map(({ id, estado }, i) => (
        <li key={id} className="flex flex-col items-center gap-1 min-w-0 text-center">
          <span className={cn('grid place-items-center size-7 border-[1.5px] rounded-full text-[0.75rem] font-semibold', DOT_TONE[estado])} aria-hidden="true">
            {estado === 'aprovado' ? '✓' : i + 1}
          </span>
          <span className={cn('max-w-full text-[0.6875rem] leading-[1.2] [overflow-wrap:anywhere]', estado === 'atual' ? 'text-ink font-semibold' : 'text-muted')}>
            {STEP_LABEL[id]}
            <span className="sr-only">: {estado}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
