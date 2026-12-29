'use client';

import { useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';
import { countText, valueText } from '@/lib/capture/result-view';
import type { ResultRow } from '@/lib/capture/types';
import { NO_DATA } from '@/styles/conta';
import type { DrawerSalesProps } from './types';

/** O que este post trouxe pelos links rastreados. Sem link ligado a ele: "Sem dado". */
export default function DrawerSales({ mediaRowId }: DrawerSalesProps) {
  const [state, setState] = useState<{ id: string; row: ResultRow | null } | null>(null);

  useEffect(() => {
    let alive = true;
    apiJson<{ linhas: ResultRow[] }>('/api/links/resultados', { cache: 'no-store' })
      .then((data) => alive && setState({ id: mediaRowId, row: data.linhas.find((r) => r.mediaRowIds.includes(mediaRowId)) ?? null }))
      .catch(() => alive && setState({ id: mediaRowId, row: null }));
    return () => {
      alive = false;
    };
  }, [mediaRowId]);

  if (state?.id !== mediaRowId) return <p className={NO_DATA}>Lendo os links…</p>;
  const row = state.row;
  return (
    <p className={NO_DATA}>
      Cliques no link: {row ? row.cliques : 'Sem dado'} · Contatos: {countText(row?.contatos ?? null)} · Vendas: {countText(row?.vendas ?? null)} · Valor: {valueText(row?.valorCentavos ?? null)}
    </p>
  );
}
