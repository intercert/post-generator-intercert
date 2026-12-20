'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';

// Lê uma rota de números da conta (/api/conta/...) e diz se está carregando, deu certo ou deu erro.
// Carregando vale também enquanto o endereço ou o "recarregar" mudam, sem setState síncrono no efeito.

interface Result<T> {
  url: string;
  version: number;
  data?: T;
  error?: string;
}

export type AccountData<T> = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; data: T };

export function useAccountData<T>(url: string): { state: AccountData<T>; reload: () => void } {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    let alive = true;
    apiJson<T>(url, { cache: 'no-store' })
      .then((data) => alive && setResult({ url, version, data }))
      .catch((error: unknown) => alive && setResult({ url, version, error: error instanceof Error ? error.message : 'Não foi possível ler os números da conta.' }));
    return () => {
      alive = false;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result && result.url === url && result.version === version ? result : null;
  if (!current) return { state: { status: 'loading' }, reload };
  if (current.error !== undefined) return { state: { status: 'error', message: current.error }, reload };
  return { state: { status: 'ok', data: current.data as T }, reload };
}
