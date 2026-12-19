'use client';

// "Pedir plano de publicação" na janela de um post do Calendário que já tem arte. O Gerente de publicação só PROPÕE o
// horário (AD-8): o pedido cria um plano na caixa de Aprovações, e é lá que o dono confirma e a publicação é agendada.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PlanBlock, PlanView } from '@/lib/agents/publication-manager';
import type { Slot } from '@/lib/calendar';
import { BTN_SMALL, ERROR, btn } from '@/app/_conta/estilos';
import { fetchPlan, requestPlan } from './publicacao-client';

// Os parágrafos desta janela não têm margem (a caixa já espaça com o gap).
const HINT_FLAT = 'text-[0.875rem] text-muted';
const COLUMN = 'flex flex-col items-start gap-2';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'blocked'; block: PlanBlock }
  | { status: 'ready' }
  | { status: 'waiting'; plan: PlanView }
  | { status: 'asking' };

export default function PublicationRequest({ date, slot }: { date: string; slot: Slot }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [askError, setAskError] = useState<string | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    fetchPlan(date, slot, abort.signal)
      .then(({ plano, bloqueio }) => setState(plano ? { status: 'waiting', plan: plano } : bloqueio ? { status: 'blocked', block: bloqueio } : { status: 'ready' }))
      .catch((e: unknown) => {
        if (!abort.signal.aborted) setState({ status: 'error', message: e instanceof Error ? e.message : 'Não foi possível consultar o plano de publicação.' });
      });
    return () => abort.abort();
  }, [date, slot, attempt]);

  async function ask() {
    setState({ status: 'asking' });
    setAskError(null);
    try {
      setState({ status: 'waiting', plan: await requestPlan(date, slot) });
    } catch (e) {
      setAskError(e instanceof Error ? e.message : 'Não foi possível pedir o plano.');
      setAttempt((n) => n + 1);
    }
  }

  return (
    <section className={`${COLUMN} px-3.5 py-3 border border-line rounded-xl`} aria-label="Plano de publicação" aria-busy={state.status === 'loading' || state.status === 'asking'}>
      <h3 className="font-display text-[0.9375rem]">Publicação</h3>
      {state.status === 'loading' && <p className={HINT_FLAT}>Conferindo se este post já pode ser publicado…</p>}
      {state.status === 'error' && (
        <div role="alert">
          <p className={ERROR}>{state.message}</p>
          <button type="button" className={btn('quiet', BTN_SMALL)} onClick={() => setAttempt((n) => n + 1)}>
            Tentar de novo
          </button>
        </div>
      )}
      {state.status === 'blocked' && (
        <div className={COLUMN} role="status">
          <p>{state.block.mensagem}</p>
          {state.block.caminho && (
            <Link className={btn('quiet', BTN_SMALL)} href={state.block.caminho.href}>
              {state.block.caminho.rotulo}
            </Link>
          )}
        </div>
      )}
      {(state.status === 'ready' || state.status === 'asking') && (
        <>
          <p className={HINT_FLAT}>O Gerente de publicação sugere o melhor horário e você confirma nas Aprovações. Nada é agendado antes do seu clique.</p>
          <button type="button" className={btn('quiet', BTN_SMALL)} disabled={state.status === 'asking'} onClick={() => void ask()}>
            {state.status === 'asking' ? 'Pedindo o plano…' : 'Pedir plano de publicação'}
          </button>
        </>
      )}
      {askError && (
        <p role="alert" className={ERROR}>
          {askError}
        </p>
      )}
      {state.status === 'waiting' && (
        <div className={COLUMN} role="status">
          <p>
            <strong>Plano esperando você:</strong> publicar em {state.plan.quandoTexto}.
          </p>
          {state.plan.motivo && <p className={HINT_FLAT}>{state.plan.motivo}</p>}
          <Link className={btn('primary', BTN_SMALL)} href="/aprovacoes">
            Abrir as Aprovações
          </Link>
        </div>
      )}
    </section>
  );
}
