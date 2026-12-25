'use client';

import { BTN_PRIMARY, PN_NOTE } from '@/styles/painel';
import { useProducts } from '../../context';
import ProductChat from '../ProductChat';

/** `/produtos`: já abre a conversa do produto mais recente; sem produto nenhum, convida a cadastrar. */
export default function ProductHome() {
  const { state, startCreating } = useProducts();
  if (state.status !== 'ok') return <p className={`${PN_NOTE} p-5`}>{state.status === 'loading' ? 'Carregando…' : ''}</p>;
  const first = state.data.produtos[0];
  if (first) return <ProductChat key={first.id} id={first.id} />;

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h2 className="font-display text-[1.375rem] font-semibold">Comece por um produto ou serviço</h2>
      <p className="max-w-md text-muted">Cada um ganha a sua própria conversa com os agentes, para você planejar, escrever anúncios e acompanhar sem misturar assuntos.</p>
      <button type="button" className={BTN_PRIMARY} onClick={startCreating}>
        Cadastrar o primeiro
      </button>
    </div>
  );
}
