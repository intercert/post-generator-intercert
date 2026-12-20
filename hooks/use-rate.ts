'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { apiJson } from '@/lib/api-client';
import { getUsdRate, setUsdRate, subscribeUsdRate, type UsdRate } from '@/lib/money/rate';

let asked = false;

/** A cotação do dia. Quem usa redesenha quando ela chega; a busca é feita uma vez por página aberta. */
export function useUsdRate(): UsdRate | null {
  const rate = useSyncExternalStore(subscribeUsdRate, getUsdRate, () => null);
  useEffect(() => {
    if (asked) return;
    asked = true;
    apiJson<{ cotacao: UsdRate | null }>('/api/cotacao')
      .then((r) => setUsdRate(r.cotacao))
      .catch(() => {
        asked = false; // tenta de novo na próxima tela; até lá os valores ficam em US$
      });
  }, []);
  return rate;
}
