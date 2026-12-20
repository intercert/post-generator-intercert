'use client';

// Quadro "Comece por aqui": os quatro primeiros passos, com o que já está feito e o próximo. Só lê; não salva nada.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CARD, HINT, btn } from '@/app/_agencia/ui';
import { apiJson } from '@/lib/api-client';
import { EMPTY_BUSINESS, type BusinessProfile } from '@/lib/business/types';
import { ONBOARDING_STEPS, accountReady, allDone, businessFilled, nextStep, type StepKey, type StepsDone } from '@/lib/handoff/onboarding';
import { usePostsStatus, useSavedPosts } from '@/lib/post-store';
import { refreshAccountView, useAccountView } from '@/lib/use-account-view';
import { useBrandConfigured, useBrandStatus } from '@/lib/use-brand';

/** `versao` muda quando a tela salva algo, para o quadro ler de novo. */
function useSteps(versao: string | number): StepsDone {
  const brandConfigured = useBrandConfigured();
  const { status: brandStatus } = useBrandStatus();
  const posts = useSavedPosts();
  const { status: postsStatus } = usePostsStatus();
  const account = useAccountView();
  const [ficha, setFicha] = useState<boolean | null>(null);

  useEffect(() => refreshAccountView(), [versao]);

  useEffect(() => {
    let cancelled = false;
    apiJson<{ ficha: BusinessProfile }>('/api/negocio', { cache: 'no-store' })
      .then((data) => {
        if (!cancelled) setFicha(businessFilled({ ...EMPTY_BUSINESS, ...data.ficha }));
      })
      // Sem resposta, o passo fica "não conferido"
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [versao]);

  return {
    marca: brandStatus === 'ready' ? brandConfigured : null,
    ficha,
    instagram: account ? accountReady(account) : null,
    post: postsStatus === 'ready' ? Object.keys(posts).length > 0 : null
  };
}

function NextLink({ done, atual }: { done: StepsDone; atual?: StepKey }) {
  const next = nextStep(done, atual);
  if (!next) return null;
  return (
    <Link className={`${btn('primary', 'sm')} self-start`} href={next.href}>
      Próximo passo: {next.titulo}
    </Link>
  );
}

/** Só o botão do próximo passo, para ficar ao lado da mensagem de "salvo". */
export function ProximoPasso({ atual, versao = 0 }: { atual: StepKey; versao?: string | number }) {
  return <NextLink done={useSteps(versao)} atual={atual} />;
}

export default function ComeceAqui({
  atual,
  versao = 0,
  ocultarQuandoCompleto = false
}: {
  /** A tela em que o quadro está. */
  atual?: StepKey;
  versao?: string | number;
  ocultarQuandoCompleto?: boolean;
}) {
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
