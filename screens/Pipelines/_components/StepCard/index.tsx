'use client';

import { CARD, EYEBROW } from '@/styles/agencia';
import { PIPELINE_STEPS } from '@/lib/pipeline/types';
import { STEP_LABEL, stepStates, type StepState } from '@/lib/pipeline-screen';
import { cn } from '@/lib/utils';
import type { StepCardProps } from './types';

const STATE_TEXT: Record<StepState, string> = { aprovado: 'Aprovado', atual: 'Passo atual', pendente: 'Pendente' };

/** O cartão de um passo. */
export default function StepCard({ pipeline, step, children }: StepCardProps) {
  const state = stepStates(pipeline.aprovados).find((s) => s.id === step)!.estado;
  const number = PIPELINE_STEPS.indexOf(step) + 1;
  return (
    <section className={cn(CARD, 'gap-3', state === 'atual' && 'border-accent')} aria-label={`Passo ${number}: ${STEP_LABEL[step]}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-[1.25rem] font-semibold">
          Passo {number} · {STEP_LABEL[step]}
        </h2>
        <span className={cn(EYEBROW, state === 'aprovado' && 'text-ok')}>{STATE_TEXT[state]}</span>
      </header>
      {children}
    </section>
  );
}
