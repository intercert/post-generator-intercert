'use client';

import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import { errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { Trail, TrailStep } from '@/lib/products/trail';

/** A trilha de um produto e o passo que está sendo gerado agora. */
export function useTrail(productId: string) {
  const { state, reload } = useAccountData<{ trilha: Trail }>(`/api/produtos/${productId}/trilha`);
  const [generated, setGenerated] = useState<Trail | null>(null);
  const [working, setWorking] = useState<TrailStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(passo: TrailStep) {
    setWorking(passo);
    setError(null);
    setNotice(null);
    const fallback = 'O agente não conseguiu concluir.';
    try {
      const res = await fetch(`/api/produtos/${productId}/trilha`, jsonRequest('POST', { passo }));
      if (!res.ok) throw new Error(await errorFrom(res, fallback));
      const data = await readKeepAliveJson<{ trilha: Trail; aviso: string | null }>(res, fallback);
      setGenerated(data.trilha);
      setNotice(data.aviso);
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    }
    setWorking(null);
  }

  const trail = generated ?? (state.status === 'ok' ? state.data.trilha : null);
  const loadError = state.status === 'error' ? state.message : null;
  return { trail, working, error: error ?? loadError, notice, run, reload };
}

export type TrailController = ReturnType<typeof useTrail>;
