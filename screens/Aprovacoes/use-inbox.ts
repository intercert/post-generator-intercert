'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';
import type { InboxResponse } from '@/lib/agents/inbox';
import { inboxUrl, type InboxFilterState } from '@/lib/agents/inbox-client';

interface Result {
  url: string;
  version: number;
  data?: InboxResponse;
  error?: string;
}

/**
 * Lê a caixa. Ao trocar o filtro ou recarregar, `data` continua sendo a última leitura (a lista não some) e `loading`
 * diz que uma nova está a caminho; `error` vale só para a leitura atual.
 */
export function useInbox(filter: InboxFilterState, refreshKey = 0) {
  const url = inboxUrl(filter);
  const [reloads, setVersion] = useState(0);
  // Muda quando o dono recarrega ou quando algo que estava sendo gerado fica pronto
  const version = reloads + refreshKey;
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    let alive = true;
    apiJson<InboxResponse>(url, { cache: 'no-store' })
      .then((data) => alive && setResult({ url, version, data }))
      .catch((e: unknown) => alive && setResult({ url, version, error: e instanceof Error ? e.message : 'Não foi possível ler a caixa de aprovações.' }));
    return () => {
      alive = false;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const current = result && result.url === url && result.version === version ? result : null;
  return { data: current?.data ?? result?.data ?? null, loading: current === null, error: current?.error ?? null, reload };
}
