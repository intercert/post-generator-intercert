'use client';

import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import { errorFrom, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { Trail, TrailStep } from '@/lib/products/trail';

/** A trilha de um produto e o passo que está sendo gerado agora. */
export function useTrail(productId: string) {
  const { state, reload } = useAccountData<{ trilha: Trail }>(`/api/produtos/${productId}/trilha`);
  // Guarda a última trilha para a tela não piscar enquanto relê (e a releitura pega a aprovação feita em outra tela)
  const [latest, setLatest] = useState<Trail | null>(null);
  const [working, setWorking] = useState<{ passo: TrailStep; pecaId?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(passo: TrailStep, pecaId?: string) {
    setWorking({ passo, pecaId });
    setError(null);
    setNotice(null);
    const fallback = 'O agente não conseguiu concluir.';
    try {
      const res = await fetch(`/api/produtos/${productId}/trilha`, jsonRequest('POST', { passo, pecaId }));
      if (!res.ok) throw new Error(await errorFrom(res, fallback));
      const data = await readKeepAliveJson<{ trilha: Trail; aviso: string | null }>(res, fallback);
      setLatest(data.trilha);
      reload();
      setNotice(data.aviso);
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    }
    setWorking(null);
  }

  const trail = state.status === 'ok' ? state.data.trilha : latest;
  const loadError = state.status === 'error' ? state.message : null;
  return { trail, working, error: error ?? loadError, notice, run, reload };
}

export type TrailController = ReturnType<typeof useTrail>;
