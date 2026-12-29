'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';
import { countText, valueText } from '@/lib/capture/result-view';
import { LINK_ORIGIN_LABEL, type ResultRow } from '@/lib/capture/types';
import { formatDay } from '@/lib/leads/lead-view';
import { ERROR, NO_DATA } from '@/styles/conta';

const CELL = 'border-t border-line px-3 py-2 text-left align-top';

/** Cliques, contatos, vendas e valor por publicação, somados desde a criação de cada link (não seguem o período). */
export default function SalesTable() {
  const [rows, setRows] = useState<ResultRow[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    apiJson<{ linhas: ResultRow[] }>('/api/links/resultados', { cache: 'no-store' })
      .then((data) => alive && setRows(data.linhas))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Não foi possível ler os resultados dos links.'));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="flex flex-col gap-3 p-4 border border-line rounded-2xl bg-surface" aria-labelledby="o-que-vende">
      <h2 id="o-que-vende" className="font-display text-[1.125rem] font-semibold">
        O que trouxe contato e venda
      </h2>
      {error && (
        <p className={ERROR} role="alert">
          {error}
        </p>
      )}
      {!rows && !error && <p className={NO_DATA}>Carregando…</p>}
      {rows?.length === 0 && (
        <p className={NO_DATA}>
          Sem dado ainda. <Link href="/links">Crie um link para divulgar</Link> para saber qual publicação traz contato.
        </p>
      )}
      {rows && rows.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-[0.875rem]">
              <thead className="text-muted">
                <tr>
                  <th className="px-3 py-2 text-left">Publicação</th>
                  <th className="px-3 py-2 text-left">Cliques</th>
                  <th className="px-3 py-2 text-left">Contatos</th>
                  <th className="px-3 py-2 text-left">Vendas</th>
                  <th className="px-3 py-2 text-left">Valor</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.chave}>
                    <td className={CELL}>
                      <span className="block font-semibold">{r.titulo}</span>
                      <span className="text-muted">
                        {LINK_ORIGIN_LABEL[r.origem]}
                        {r.date ? ` · ${formatDay(r.date)}` : ''}
                      </span>
                    </td>
                    <td className={CELL}>{r.cliques}</td>
                    <td className={CELL}>{countText(r.contatos)}</td>
                    <td className={CELL}>{countText(r.vendas)}</td>
                    <td className={CELL}>{valueText(r.valorCentavos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={NO_DATA}>Somado desde a criação de cada link. Venda é o lead marcado como “Fechou”; o valor é o anotado nele.</p>
        </>
      )}
    </section>
  );
}
