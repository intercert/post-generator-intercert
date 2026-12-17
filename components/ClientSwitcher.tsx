'use client';

import './client-switcher.css';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ICON_UNFOLD } from '@/components/nav-icons';
import { clientsStore, switchClient, useClients } from '@/lib/use-clients';

/**
 * Seletor do cliente ativo, na barra superior. Mostra o cliente de agora, lista os outros ativos e leva a /clientes.
 * Trocar recarrega a página: todos os dados da tela passam a ser do novo cliente.
 */
export default function ClientSwitcher({ fallbackName }: { fallbackName: string }) {
  const { status, data } = useClients();
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const active = data.clients.find((c) => c.id === data.activeId);
  const others = data.clients.filter((c) => c.ativo && c.id !== data.activeId);
  const name = active?.nome ?? fallbackName;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape') setOpen(false);
      } else if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  async function pick(id: string) {
    setBusyId(id);
    setError(null);
    const message = await switchClient(id);
    // Deu certo: a página recarrega sozinha. Só chega aqui se falhou.
    if (message) {
      setError(message);
      setBusyId(null);
    }
  }

  return (
    <div className="cs-wrap" ref={wrapRef}>
      <button
        type="button"
        className="cs-trigger"
        onClick={() => {
          setOpen((o) => !o);
          if (status === 'error') void clientsStore.refresh();
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Cliente ativo: ${name}. Trocar de cliente`}
      >
        <span className="cs-text">
          <strong>{name}</strong>
          <small>Cliente ativo</small>
        </span>
        <span className="cs-unfold" aria-hidden="true">
          {ICON_UNFOLD}
        </span>
      </button>

      {open && (
        <div className="cs-menu" role="menu" aria-label="Clientes">
          {status === 'error' && (
            <p className="cs-note" role="alert">
              Não foi possível ler os clientes.{' '}
              <button type="button" className="cs-link" onClick={() => void clientsStore.refresh()}>
                Tentar de novo
              </button>
            </p>
          )}
          {status === 'loading' && <p className="cs-note">Carregando os clientes…</p>}
          {active && (
            <div className="cs-item cs-current" role="menuitem" aria-current="true" tabIndex={-1}>
              <span>{active.nome}</span>
              <small>Em uso</small>
            </div>
          )}
          {others.map((c) => (
            <button key={c.id} type="button" role="menuitem" className="cs-item" disabled={busyId !== null} onClick={() => void pick(c.id)}>
              <span>{c.nome}</span>
              {busyId === c.id && <small>Trocando…</small>}
            </button>
          ))}
          {status === 'ready' && others.length === 0 && <p className="cs-note">Nenhum outro cliente ativo.</p>}
          {error && (
            <p className="cs-note cs-error" role="alert">
              {error}
            </p>
          )}
          <Link href="/clientes" role="menuitem" className="cs-item cs-manage" onClick={() => setOpen(false)}>
            Gerenciar clientes
          </Link>
        </div>
      )}
    </div>
  );
}
