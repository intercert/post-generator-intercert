'use client';

import './clientes.css';
import { useState } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import { Card, Eyebrow, Sentence, SkeletonCard } from '@/components/painel/ui';
import type { ClientCard } from '@/lib/clients';
import { clientsStore, switchClient, type ClientsData } from '@/lib/use-clients';
import ClientDrawer from './ClientDrawer';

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
    <section className="pn-bar" aria-label="Clientes">
      <div className="pn-bar-start">
        <button type="button" className="btn btn-primary" onClick={() => setOpen('novo')}>
          Novo cliente
        </button>
        <span className="pn-note">Cada cliente tem a sua identidade, o seu calendário e os seus posts. Trocar de cliente muda o painel todo.</span>
      </div>
    </section>
  );

  if (state.status === 'loading') {
    return (
      <main className="pn-page">
        {bar}
        <section className="cl-grid" aria-busy="true" aria-label="Carregando os clientes">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </section>
      </main>
    );
  }

  if (state.status === 'error') {
    return (
      <main className="pn-page">
        {bar}
        <div className="pn-empty" role="alert">
          <h2>Não foi possível ler os clientes</h2>
          <p>{state.message}</p>
          <div className="pn-empty-actions">
            <button type="button" className="btn btn-primary" onClick={reload}>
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
    <main className={`pn-page${open ? ' pn-with-drawer' : ''}`}>
      {bar}
      {inUse ? <Sentence>Trabalhando com {inUse.nome}</Sentence> : null}
      {switchError ? (
        <p className="error" role="alert">
          {switchError}
        </p>
      ) : null}
      {clients.length === 0 ? (
        <div className="pn-empty">
          <h2>Nenhum cliente ainda</h2>
          <p>Crie o primeiro cliente para começar. Cada um fica com a própria identidade visual, calendário e posts.</p>
        </div>
      ) : (
        <section className="cl-grid" aria-label="Lista de clientes">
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
    <Card className={`cl-card${selected ? ' cl-selected' : ''}${client.ativo ? '' : ' cl-inactive'}`} label={`Cliente ${client.nome}`}>
      <div className="cl-head">
        <div>
          <h2 className="cl-name">{client.nome}</h2>
          <p className="cl-sub">{client.responsavel ? `Responsável: ${client.responsavel}` : 'Sem responsável na ficha'}</p>
        </div>
        <span className="cl-badge" data-tone={inUse ? 'use' : client.ativo ? 'on' : 'off'}>
          {inUse ? 'Em uso' : client.ativo ? 'Ativo' : 'Inativo'}
        </span>
      </div>
      <dl className="cl-stats">
        <div>
          <dt>
            <Eyebrow>Instagram</Eyebrow>
          </dt>
          <dd>
            {client.instagram ? `@${client.instagram}` : 'Não informado'}
            <small className="cl-sub">{client.instagramConectado ? ' · conta conectada' : ' · sem conta conectada'}</small>
          </dd>
        </div>
        <div>
          <dt>
            <Eyebrow>Posts do mês</Eyebrow>
          </dt>
          <dd>{client.postsDoMes}</dd>
        </div>
      </dl>
      {pendingMemory > 0 ? (
        <button type="button" className="cl-badge cl-memory-badge" data-tone="use" onClick={onOpenMemory}>
          {pendingMemory} {pendingMemory === 1 ? 'sugestão de memória espera você' : 'sugestões de memória esperam você'}
        </button>
      ) : null}
      <div className="cl-actions">
        <button type="button" className="btn btn-quiet" onClick={onOpen}>
          Abrir ficha
        </button>
        {!inUse && client.ativo ? (
          <button type="button" className="btn btn-primary" onClick={onWork} disabled={busy}>
            {busy ? 'Trocando…' : 'Trabalhar com este'}
          </button>
        ) : null}
      </div>
    </Card>
  );
}
