'use client';

// Quadro "Comece por aqui": os quatro primeiros passos, com o que já está feito e o próximo. Só lê; não salva nada.
import Link from 'next/link';
import { CARD, HINT } from '@/styles/agencia';
import { ONBOARDING_STEPS, allDone } from '@/lib/handoff/onboarding';
import { useSteps } from '@/hooks/use-onboarding-steps';
import NextLink from '@/components/ui/NextLink';
import type { ComeceAquiProps } from './types';

export default function ComeceAqui({
  atual,
  versao = 0,
  ocultarQuandoCompleto = false
}: ComeceAquiProps) {
  const done = useSteps(versao);
  const complete = allDone(done);
  if (complete && ocultarQuandoCompleto) return null;

  return (
    <section className={`${CARD} gap-3`} aria-label="Comece por aqui">
      <h2 className="font-display text-[1.25rem] font-semibold">Comece por aqui</h2>
      <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-2.5 m-0 p-0 list-none">
        {ONBOARDING_STEPS.map((step, i) => (
          <li key={step.key}>
            <Link
              className="flex flex-col gap-0.5 h-full px-3.5 py-3 border border-line rounded-(--radius-control) text-ink no-underline hover:border-accent-text aria-[current=page]:border-accent aria-[current=page]:bg-accent-wash"
              href={step.href}
              aria-current={step.key === atual ? 'page' : undefined}
            >
              <span className="text-[0.9375rem] font-semibold">
                {i + 1}. {step.titulo}
              </span>
              <span className={HINT}>{step.dica}</span>
              <span className={`text-[0.8125rem] font-semibold ${done[step.key] ? 'text-ok' : 'text-muted'}`}>
                {done[step.key] === null ? 'Não conferido' : done[step.key] ? '✓ Feito' : 'Falta fazer'}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {complete ? <p className={HINT}>Tudo pronto. Os quatro passos estão feitos.</p> : <NextLink done={done} atual={atual} />}
    </section>
  );
}
