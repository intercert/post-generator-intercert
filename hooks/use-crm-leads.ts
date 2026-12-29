'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';
import type { CrmLead } from '@/lib/leads/crm-lista';

export type CrmLeadsState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; leads: CrmLead[] };

// A última lista lida: abrir um lead e voltar não pisca a tela enquanto a leitura nova não chega
let lastRead: CrmLead[] | null = null;

export function useCrmLeads(): { state: CrmLeadsState; reload: () => void } {
  const [state, setState] = useState<CrmLeadsState>(() => (lastRead ? { status: 'ok', leads: lastRead } : { status: 'loading' }));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiJson<{ leads: CrmLead[] }>('/api/leads/crm', { cache: 'no-store' })
      .then((r) => {
        lastRead = r.leads;
        if (!cancelled) setState({ status: 'ok', leads: r.leads });
      })
      .catch((error: unknown) => {
        lastRead = null;
        if (!cancelled) setState({ status: 'error', message: error instanceof Error ? error.message : 'Não foi possível ler os leads do CRM.' });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { state, reload };
}
