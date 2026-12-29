'use client';

import { BTN_QUIET_SM, ERROR_BOX, PN_EMPTY, PN_EMPTY_P, PN_NOTE } from '@/styles/painel';
import type { PanelProps } from './types';

/** A moldura de cada aba: atualizar, erro, avisos e lista vazia. O erro de uma aba não afeta a outra. */
export default function Panel({ loading, error, ready, avisos, total, empty, onReload, children }: PanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={BTN_QUIET_SM} onClick={onReload} disabled={loading}>
          {loading ? 'Lendo o Instagram…' : 'Atualizar'}
        </button>
        <span className={PN_NOTE} role="status">
          {ready && !loading ? `${total} na lista` : ''}
        </span>
      </div>
      {error && (
        <p className={ERROR_BOX} role="alert">
          {error}
        </p>
      )}
      {avisos.map((a) => (
        <p key={a} className="text-[0.875rem] text-warn-text">
          {a}
        </p>
      ))}
      {ready && total === 0 && !error && (
        <div className={PN_EMPTY}>
          <p className={PN_EMPTY_P}>{empty}</p>
        </div>
      )}
      <div className="grid items-start gap-4 min-[1000px]:grid-cols-2">{children}</div>
    </div>
  );
}
