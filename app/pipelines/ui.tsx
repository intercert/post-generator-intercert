'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { CARD, CHIP, EYEBROW, FIELD_INPUT, btn } from '@/app/_agencia/ui';
import { PIPELINE_STEPS, type PipelineHealth, type PipelineStepId, type PipelineView } from '@/lib/pipeline/types';
import { HEALTH_LABEL, STEP_LABEL, stepStates, type StepState } from '@/lib/pipeline-screen';
import { cn } from '@/lib/utils';

export const INPUT = `${FIELD_INPUT} max-[899px]:min-h-11`;
export const TEXTAREA = `${INPUT} min-h-24 resize-y leading-normal`;

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Não foi possível concluir o pedido.');

/** Uma ação do dono: desabilita enquanto roda e guarda o erro para mostrar no lugar. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      setError(messageOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}

export function ErrorLine({ children }: { children: ReactNode }) {
  return children ? (
    <p className="m-0 text-danger text-[0.875rem]" role="alert">
      {children}
    </p>
  ) : null;
}

const HEALTH_TONE: Record<PipelineHealth, string> = {
  'indo-bem': 'bg-ok-wash text-ok',
  'precisa-ajuste': 'bg-warn-wash text-warn-text',
  'poucos-dados': 'bg-surface-variant text-muted'
};

export function HealthChip({ health }: { health: PipelineHealth }) {
  return <span className={cn(CHIP, HEALTH_TONE[health])}>{HEALTH_LABEL[health]}</span>;
}

export function DemoChip() {
  return <span className={cn(CHIP, 'border border-dashed border-line-strong text-muted')}>Exemplo</span>;
}

const DOT_TONE: Record<StepState, string> = {
  aprovado: 'border-ok bg-ok-wash text-ok',
  atual: 'border-accent bg-accent text-on-accent',
  pendente: 'border-line-strong bg-transparent text-muted'
};

/** Os cinco passos em fila: aprovado (✓), atual e pendente. O estado também vai no texto para leitores de tela. */
export function Steps({ aprovados }: { aprovados: readonly PipelineStepId[] }) {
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

const STATE_TEXT: Record<StepState, string> = { aprovado: 'Aprovado', atual: 'Passo atual', pendente: 'Pendente' };

/** O cartão de um passo. */
export function StepCard({ pipeline, step, children }: { pipeline: PipelineView; step: PipelineStepId; children: ReactNode }) {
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

/** "Aprovar" (ou desfazer). `onApprove` deixa o passo gravar antes o que estiver editado. */
export function ApproveButton({ approved, disabled, onApprove }: { approved: boolean; disabled?: boolean; onApprove: (aprovado: boolean) => void }) {
  return (
    <button type="button" className={btn(approved ? 'quiet' : 'primary', 'sm')} disabled={disabled} onClick={() => onApprove(!approved)}>
      {approved ? 'Desfazer aprovação' : 'Aprovar'}
    </button>
  );
}
