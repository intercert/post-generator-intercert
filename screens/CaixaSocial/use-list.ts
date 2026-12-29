'use client';

import { useCallback, useEffect, useState } from 'react';

/** Uma lista lida na Meta por demanda: quando `enabled` liga pela primeira vez, no botão de atualizar e depois de cada ação. */
export function useList<T>(load: () => Promise<T>, enabled: boolean) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [readAt, setReadAt] = useState(0);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await load());
      setReadAt(Date.now());
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível ler o Instagram.');
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    if (!enabled) return;
    const timer = window.setTimeout(() => void reload());
    return () => window.clearTimeout(timer);
  }, [enabled, reload]);

  return { data, error, loading, readAt, reload };
}
