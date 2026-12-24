'use client';

import { useState } from 'react';
import Card from '@/components/ui/Card';
import type { AdsRow } from '@/lib/ads/types';
import { countText, moneyText, percentText, roasText } from '@/lib/ads/view';
import { PN_CARD_HEAD, PN_NOTE, PN_SECTION_H2, PN_TAB, PN_TABS } from '@/styles/painel';
import type { RowsTableProps } from './types';

const TH = 'border-b border-line px-3 py-2.5 text-right font-mono text-[0.6875rem] font-medium tracking-[0.06em] whitespace-nowrap text-muted uppercase first:pl-0 first:text-left';
const TD = 'border-b border-line px-3 py-2.5 text-right font-mono whitespace-nowrap tabular-nums text-ink first:pl-0 first:text-left';

const COLUMNS: readonly { label: string; value: (row: AdsRow, currency: string) => string }[] = [
  { label: 'Gasto', value: (r, c) => moneyText(r.gasto, c) },
  { label: 'Impressões', value: (r) => countText(r.impressoes) },
  { label: 'Alcance', value: (r) => countText(r.alcance) },
  { label: 'Cliques', value: (r) => countText(r.cliques) },
  { label: 'CTR', value: (r) => percentText(r.ctr) },
  { label: 'Por clique', value: (r, c) => moneyText(r.custoPorClique, c) },
  { label: 'Conversas', value: (r) => countText(r.conversas) },
  { label: 'Por conversa', value: (r, c) => moneyText(r.custoPorConversa, c) },
  { label: 'Visitas', value: (r) => countText(r.visitas) },
  { label: 'Carrinho', value: (r) => countText(r.carrinhos) },
  { label: 'Checkout', value: (r) => countText(r.checkouts) },
  { label: 'Compras', value: (r) => countText(r.compras) },
  { label: 'Por compra', value: (r, c) => moneyText(r.custoPorCompra, c) },
  { label: 'Valor', value: (r, c) => moneyText(r.valorCompras, c) },
  { label: 'ROAS', value: (r) => roasText(r.roas) }
];

const VIEWS = [
  { id: 'campanhas', label: 'Campanhas' },
  { id: 'anuncios', label: 'Anúncios' }
] as const;

/** Os mesmos números por campanha ou por anúncio, do que gastou mais para o que gastou menos. */
export default function RowsTable({ campanhas, anuncios, moeda }: RowsTableProps) {
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('campanhas');
  const rows = view === 'campanhas' ? campanhas : anuncios;

  return (
    <Card label="Resultados por campanha e por anúncio">
      <div className={PN_CARD_HEAD}>
        <h2 className={PN_SECTION_H2}>Por campanha e anúncio</h2>
        <div className={PN_TABS} role="tablist" aria-label="Agrupar por">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" role="tab" className={PN_TAB} aria-selected={v.id === view} onClick={() => setView(v.id)}>
              {v.label}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className={PN_NOTE}>Nenhuma linha neste período.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[0.875rem]">
            <thead>
              <tr>
                <th scope="col" className={TH}>
                  {view === 'campanhas' ? 'Campanha' : 'Anúncio'}
                </th>
                {COLUMNS.map((c) => (
                  <th key={c.label} scope="col" className={TH}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="[&:last-child>*]:border-b-0">
                  <th scope="row" className="max-w-[18rem] min-w-[10rem] border-b border-line py-2.5 pr-3 text-left font-medium text-ink">
                    {row.nome}
                    {row.campanha && <span className="block text-[0.75rem] font-normal text-muted">{row.campanha}</span>}
                  </th>
                  {COLUMNS.map((c) => (
                    <td key={c.label} className={TD}>
                      {c.value(row, moeda)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
