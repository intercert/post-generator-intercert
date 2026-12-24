'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import PageHeader from '@/components/ui/PageHeader';
import ProductForm from '@/components/ui/ProductForm';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { Product, ProductData } from '@/lib/products/chat';
import { BTN_PRIMARY, CARD_GRID, PN_EMPTY, PN_EMPTY_ACTIONS, PN_EMPTY_H2, PN_EMPTY_P, PN_NOTE, PN_PAGE } from '@/styles/painel';

/** Os produtos e serviços da empresa; cada um abre a própria conversa. */
export default function ProductsView() {
  const router = useRouter();
  const { state, reload } = useAccountData<{ produtos: Product[] }>('/api/produtos');
  const [creating, setCreating] = useState(false);

  async function create(data: ProductData) {
    const { produto } = await apiJson<{ produto: Product }>('/api/produtos', jsonRequest('POST', data));
    router.push(`/produtos/${produto.id}`);
  }

  return (
    <main className={PN_PAGE}>
      <PageHeader
        href="/produtos"
        description="Cada produto ou serviço tem a sua conversa e o seu contexto com os agentes."
        actions={
          <button type="button" className={BTN_PRIMARY} onClick={() => setCreating(true)}>
            Novo produto ou serviço
          </button>
        }
      />
      {creating ? (
        <Card label="Novo produto ou serviço">
          <ProductForm submitLabel="Criar e conversar" onSubmit={create} onCancel={() => setCreating(false)} />
        </Card>
      ) : null}
      {state.status === 'loading' ? <SkeletonCard /> : null}
      {state.status === 'error' ? (
        <div className={PN_EMPTY} role="alert">
          <h2 className={PN_EMPTY_H2}>Não foi possível ler os produtos</h2>
          <p className={PN_EMPTY_P}>{state.message}</p>
          <div className={PN_EMPTY_ACTIONS}>
            <button type="button" className={BTN_PRIMARY} onClick={reload}>
              Tentar de novo
            </button>
          </div>
        </div>
      ) : null}
      {state.status === 'ok' && state.data.produtos.length === 0 && !creating ? (
        <div className={PN_EMPTY}>
          <h2 className={PN_EMPTY_H2}>Nenhum produto ainda</h2>
          <p className={PN_EMPTY_P}>Cadastre o primeiro para começar a conversar sobre ele.</p>
        </div>
      ) : null}
      {state.status === 'ok' ? (
        <section className={CARD_GRID}>
          {state.data.produtos.map((p) => (
            <Link key={p.id} href={`/produtos/${p.id}`} className="text-inherit no-underline">
              <Card>
                <Eyebrow>{p.tipo === 'servico' ? 'Serviço' : 'Produto'}</Eyebrow>
                <h2 className="font-display text-[1.25rem] font-semibold break-words">{p.nome}</h2>
                <p className={PN_NOTE}>{p.preco || p.descricao.slice(0, 100)}</p>
              </Card>
            </Link>
          ))}
        </section>
      ) : null}
    </main>
  );
}
