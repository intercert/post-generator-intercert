'use client';

import Link from 'next/link';
import { useState } from 'react';
import { BTN_QUIET_SM, ERROR_BOX, PN_LINK } from '@/styles/painel';
import { createLeadFrom, setMark } from '../../caixa-client';
import type { ItemActionsProps } from './types';

/** "Virar lead" e "Não precisa responder". Nenhum dos dois fala com a pessoa. */
export default function ItemActions({ item, onMarked, onLeadCreated }: ItemActionsProps) {
  const { kind, autor, texto, jaELead, situacao, chave } = item;
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState(false);
  const [error, setError] = useState('');

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {jaELead || created ? (
          <Link href="/leads" className={PN_LINK}>
            Já está nos Leads
          </Link>
        ) : (
          autor && (
            <button
              type="button"
              className={BTN_QUIET_SM}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await createLeadFrom(autor, kind, texto);
                  setCreated(true);
                  onLeadCreated();
                })
              }
            >
              Virar lead
            </button>
          )
        )}
        {situacao !== 'respondido' && (
          <button
            type="button"
            className={BTN_QUIET_SM}
            disabled={busy}
            onClick={() =>
              run(async () => {
                await setMark(kind, chave, situacao !== 'marcado');
                onMarked();
              })
            }
          >
            {situacao === 'marcado' ? 'Voltar para pendentes' : 'Não precisa responder'}
          </button>
        )}
      </div>
      {error && (
        <p className={`${ERROR_BOX} w-full`} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
