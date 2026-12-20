'use client';

import { useCallback, useState } from 'react';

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
