'use client';

import { useSyncExternalStore } from 'react';
import { apiJson } from '@/lib/api-client';
import type { AccountView } from '@/lib/publishing/types';

// Visão da conta do Instagram (nunca o token) compartilhada entre a pílula e o banner da barra superior.
// undefined: carregando; null: a leitura falhou; AccountView: a resposta.

type State = AccountView | null | undefined;

let state: State = undefined;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

/** Lê a conta de novo. A pílula chama a cada troca de tela, para refletir uma conexão recém-feita. */
export function refreshAccountView(): () => void {
  let alive = true;
  apiJson<AccountView>('/api/instagram/account', { cache: 'no-store' })
    .then((view) => alive && set(view))
    .catch(() => alive && set(null));
  return () => {
    alive = false;
  };
}

export function useAccountView(): State {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => state,
    () => undefined
  );
}

/** true quando a Meta recusou o token (vencido ou revogado). */
export function isAccountRefused(account: State): boolean {
  return !!account && account.conectada && (account.estado === 'vencida' || account.estado === 'revogada');
}
