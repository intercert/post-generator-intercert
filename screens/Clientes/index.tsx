'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import {
  BTN_PRIMARY,
  CARD_GRID,
  ERROR_BOX,
  PN_BAR,
  PN_BAR_START,
  PN_EMPTY,
  PN_EMPTY_ACTIONS,
  PN_EMPTY_H2,
  PN_EMPTY_P,
  PN_NOTE,
  PN_PAGE,
  PN_WITH_DRAWER
} from '@/styles/painel';
import Sentence from '@/components/ui/Sentence';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { clientsStore, switchClient, type ClientsData } from '@/hooks/use-clients';
import ClientCardView from './_components/ClientCardView';
import ClientDrawer from './_components/ClientDrawer';

/** `null` fecha a gaveta; "novo" abre o formulário de um cliente novo; um id abre a ficha dele. */
type Open = null | 'novo' | string;

/** Os clientes da agência: um cartão por empresa, a ficha numa gaveta e o botão de cliente novo. */
export default function ClientsView() {
  const { state, reload } = useAccountData<ClientsData>('/api/clientes');
  // Quantas sugestões de memória esperam o dono em cada cliente; se a leitura falhar, o cartão só não mostra o número
  const { state: pendingState, reload: reloadPending } = useAccountData<{ pendentes: Record<string, number> }>('/api/agentes/memoria/pendentes');
  const pending = pendingState.status === 'ok' ? pendingState.data.pendentes : {};
  const [open, setOpen] = useState<Open>(null);
  const [memoryFirst, setMemoryFirst] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);

  async function work(id: string) {
    setSwitching(id);
    setSwitchError(null);
    const message = await switchClient(id);
    // Deu certo: a página recarrega. Só continua aqui se falhou.
    if (message) {
      setSwitchError(message);
      setSwitching(null);
    }
  }

  const bar = (
    <section className={PN_BAR} aria-label="Clientes">
      <div className={PN_BAR_START}>
        <button type="button" className={BTN_PRIMARY} onClick={() => setOpen('novo')}>
          Novo cliente
        </button>
        <span className={PN_NOTE}>Cada cliente tem a sua identidade, o seu calendário e os seus posts. Trocar de cliente muda o painel todo.</span>
      </div>
    </section>
  );

  if (state.status === 'loading') {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/clientes" />
        {bar}
        <section className={CARD_GRID} aria-busy="true" aria-label="Carregando os clientes">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </section>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className={PN_PAGE}>
        <PageHeader href="/clientes" />
        {bar}
        <div className={PN_EMPTY} role="alert">
          <h2 className={PN_EMPTY_H2}>Não foi possível ler os clientes</h2>
          <p className={PN_EMPTY_P}>{state.message}</p>
          <div className={PN_EMPTY_ACTIONS}>
            <button type="button" className={BTN_PRIMARY} onClick={reload}>
              Tentar de novo
            </button>
          </div>
        </div>
        {open === 'novo' ? <ClientDrawer key="novo" mode="novo" onClose={() => setOpen(null)} onChanged={onChanged} /> : null}
      </main>
    );
  }

  function onChanged() {
    reload();
    void clientsStore.refresh();
  }

  const { clients, activeId } = state.data;
  const inUse = clients.find((c) => c.id === activeId);
  return (
    <main className={`${PN_PAGE}${open ? ` ${PN_WITH_DRAWER}` : ''}`}>
      <PageHeader href="/clientes" />
      {bar}
      {inUse ? <Sentence>Trabalhando com {inUse.nome}</Sentence> : null}
      {switchError ? (
        <p className={ERROR_BOX} role="alert">
          {switchError}
        </p>
      ) : null}
      {clients.length === 0 ? (
        <div className={PN_EMPTY}>
          <h2 className={PN_EMPTY_H2}>Nenhum cliente ainda</h2>
          <p className={PN_EMPTY_P}>Crie o primeiro cliente para começar. Cada um fica com a própria identidade visual, calendário e posts.</p>
        </div>
      ) : (
        <section className={CARD_GRID} aria-label="Lista de clientes">
          {clients.map((client) => (
            <ClientCardView
              key={client.id}
              client={client}
              inUse={client.id === activeId}
              selected={client.id === open}
              busy={switching === client.id}
              pendingMemory={pending[client.id] ?? 0}
              onOpen={() => {
                setMemoryFirst(false);
                setOpen(client.id);
              }}
              onOpenMemory={() => {
                setMemoryFirst(true);
                setOpen(client.id);
              }}
              onWork={() => void work(client.id)}
            />
          ))}
        </section>
      )}
      {open ? (
        <ClientDrawer
          key={`${open}:${memoryFirst}`}
          mode={open === 'novo' ? 'novo' : 'ficha'}
          id={open === 'novo' ? undefined : open}
          inUse={open === activeId}
          onClose={() => setOpen(null)}
          onChanged={onChanged}
          onWork={(id) => void work(id)}
          onMemoryChanged={reloadPending}
          startOnMemory={memoryFirst}
        />
      ) : null}
    </main>
  );
}
