'use client';

import { useRouter, useSelectedLayoutSegment } from 'next/navigation';
import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { Product, ProductData } from '@/lib/products/chat';
import { cn } from '@/lib/utils';
import { PN_CARD_BASE } from '@/styles/painel';
import ProductForm from './_components/ProductForm';
import ProductList from './_components/ProductList';
import { ProductsContext } from './context';
import type { ProdutosProps } from './types';
import { useFillHeight } from '@/hooks/use-fill-height';

const PANEL = `${PN_CARD_BASE} border-line min-h-0`;

/**
 * A área de Produtos: a lista à esquerda e a conversa do produto aberto à direita. No celular, uma de cada vez.
 */
export default function Produtos({ children }: ProdutosProps) {
  const router = useRouter();
  const selected = useSelectedLayoutSegment();
  const { state, reload } = useAccountData<{ produtos: Product[] }>('/api/produtos');
  const [creating, setCreating] = useState(false);
  const { ref, height } = useFillHeight();
  const main = selected !== null || creating;

  async function create(data: ProductData) {
    const { produto } = await apiJson<{ produto: Product }>('/api/produtos', jsonRequest('POST', data));
    setCreating(false);
    reload();
    router.push(`/produtos/${produto.id}`);
  }

  return (
    <ProductsContext.Provider value={{ state, reload, startCreating: () => setCreating(true) }}>
      <main ref={ref} style={{ height }} className="mx-auto flex min-h-[420px] w-full max-w-[1360px] gap-3 px-[clamp(8px,2vw,24px)] pt-1">
        <aside className={cn(PANEL, 'w-full flex-none md:w-64', main && 'max-md:hidden')} aria-label="Seus produtos">
          <ProductList selected={selected} onSelect={() => setCreating(false)} />
        </aside>
        <section className={cn(PANEL, 'flex-1', !main && 'max-md:hidden')}>
          {creating ? (
            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <h2 className="mb-4 font-display text-[1.375rem] font-semibold">Novo produto ou serviço</h2>
              <ProductForm submitLabel="Criar e conversar" onSubmit={create} onCancel={() => setCreating(false)} />
            </div>
          ) : (
            children
          )}
        </section>
      </main>
    </ProductsContext.Provider>
  );
}
