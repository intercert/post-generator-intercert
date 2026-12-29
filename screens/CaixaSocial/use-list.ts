'use client';

import { useCallback, useEffect, useState } from 'react';

/** Uma lista lida na Meta por demanda: ao abrir a aba, no botão "Atualizar" e depois de cada ação. */
export function useList<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await load());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ler o Instagram.');
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(() => void reload());
    return () => window.clearTimeout(timer);
  }, [reload]);

  return { data, error, loading, reload };
}
