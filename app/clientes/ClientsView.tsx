'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useState } from 'react';
import { useAccountData } from '@/hooks/use-account-data';
import {
  BTN_PRIMARY,
  BTN_QUIET,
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
import Card from '@/components/ui/Card';
import Eyebrow from '@/components/ui/Eyebrow';
import Sentence from '@/components/ui/Sentence';
import SkeletonCard from '@/components/ui/SkeletonCard';
import type { ClientCard } from '@/lib/clients';
import { clientsStore, switchClient, type ClientsData } from '@/hooks/use-clients';
import ClientDrawer from './ClientDrawer';

/** `null` fecha a gaveta; "novo" abre o formulário de um cliente novo; um id abre a ficha dele. */
type Open = null | 'novo' | string;

/** Texto de apoio do cartão e da gaveta. */
const SUB = 'text-[0.8125rem] text-muted';
/** A etiqueta do cartão (Em uso, Ativo, Inativo); vira botão quando há sugestões de memória esperando. */
const BADGE =
  'flex-none rounded-full border border-line px-2.5 py-[3px] text-[0.75rem] font-semibold data-[tone=off]:bg-surface-high data-[tone=off]:text-muted data-[tone=on]:border-ok data-[tone=on]:bg-ok-wash data-[tone=on]:text-ok data-[tone=use]:border-accent-text data-[tone=use]:text-accent-text';
const DD = 'mt-0.5 text-[0.9375rem] [overflow-wrap:anywhere]';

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

function ClientCardView({
  client,
  inUse,
  selected,
  busy,
  pendingMemory,
  onOpen,
  onOpenMemory,
  onWork
}: {
  client: ClientCard;
  inUse: boolean;
  selected: boolean;
  busy: boolean;
  pendingMemory: number;
  onOpen: () => void;
  onOpenMemory: () => void;
  onWork: () => void;
}) {
  return (
    <Card className={`gap-3.5!${selected ? ' border-accent-text!' : ''}${client.ativo ? '' : ' border-dashed! opacity-70'}`} label={`Cliente ${client.nome}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="mb-0.5 font-display text-[1.25rem] font-semibold tracking-[-0.02em] [overflow-wrap:anywhere]">{client.nome}</h2>
          <p className={SUB}>{client.responsavel ? `Responsável: ${client.responsavel}` : 'Sem responsável na ficha'}</p>
        </div>
        <span className={BADGE} data-tone={inUse ? 'use' : client.ativo ? 'on' : 'off'}>
          {inUse ? 'Em uso' : client.ativo ? 'Ativo' : 'Inativo'}
        </span>
      </div>
      <dl className="grid grid-cols-[1fr] gap-2.5">
        <div>
          <dt>
            <Eyebrow>Instagram</Eyebrow>
          </dt>
          <dd className={DD}>
            {client.instagram ? `@${client.instagram}` : 'Não informado'}
            <small className={SUB}>{client.instagramConectado ? ' · conta conectada' : ' · sem conta conectada'}</small>
          </dd>
        </div>
        <div>
          <dt>
            <Eyebrow>Posts do mês</Eyebrow>
          </dt>
          <dd className={DD}>{client.postsDoMes}</dd>
        </div>
      </dl>
      {pendingMemory > 0 ? (
        <button type="button" className={`${BADGE} cursor-pointer self-start`} data-tone="use" onClick={onOpenMemory}>
          {pendingMemory} {pendingMemory === 1 ? 'sugestão de memória espera você' : 'sugestões de memória esperam você'}
        </button>
      ) : null}
      <div className="mt-auto flex flex-wrap gap-2">
        <button type="button" className={BTN_QUIET} onClick={onOpen}>
          Abrir ficha
        </button>
        {!inUse && client.ativo ? (
          <button type="button" className={BTN_PRIMARY} onClick={onWork} disabled={busy}>
            {busy ? 'Trocando…' : 'Trabalhar com este'}
          </button>
        ) : null}
      </div>
    </Card>
  );
}
