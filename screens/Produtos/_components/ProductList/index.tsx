'use client';

import Link from 'next/link';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY_SM, BTN_QUIET_SM, ERROR_BOX, PN_NOTE } from '@/styles/painel';
import { useProducts } from '../../context';
import type { ProductListProps } from './types';

const ITEM = 'block rounded-[14px] px-3 py-2.5 text-ink no-underline hover:bg-surface-variant aria-[current=page]:bg-accent-wash';

export default function ProductList({ selected, onSelect }: ProductListProps) {
  const { state, reload, startCreating } = useProducts();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 p-3">
      <div className="flex items-center justify-between gap-2 px-1 pt-1">
        <h1 className="font-display text-[1.25rem] font-semibold">Produtos</h1>
        <button type="button" className={BTN_PRIMARY_SM} onClick={startCreating}>
          Novo
        </button>
      </div>
      {state.status === 'loading' ? <p className={cn(PN_NOTE, 'px-1')}>Carregando…</p> : null}
      {state.status === 'error' ? (
        <div className="flex flex-col items-start gap-2" role="alert">
          <p className={ERROR_BOX}>{state.message}</p>
          <button type="button" className={BTN_QUIET_SM} onClick={reload}>
            Tentar de novo
          </button>
        </div>
      ) : null}
      {state.status === 'ok' && state.data.produtos.length === 0 ? <p className={cn(PN_NOTE, 'px-1')}>Cadastre o primeiro para começar a conversar.</p> : null}
      {state.status === 'ok' ? (
        <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto">
          {state.data.produtos.map((p, i) => (
            <li key={p.id}>
              <Link href={`/produtos/${p.id}`} className={cn(ITEM, selected === null && i === 0 && 'md:bg-accent-wash')} aria-current={selected === p.id ? 'page' : undefined} onClick={onSelect}>
                <span className="block truncate text-[0.9375rem] font-semibold">{p.nome}</span>
                <span className="block truncate text-[0.8125rem] text-muted">{p.preco || (p.tipo === 'servico' ? 'Serviço' : 'Produto')}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
