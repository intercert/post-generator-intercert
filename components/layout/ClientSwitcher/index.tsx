'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ICON_UNFOLD } from '@/components/ui/NavIcons';
import { clientsStore, switchClient, useClients } from '@/hooks/use-clients';
import { cn } from '@/lib/utils';
import type { ClientSwitcherProps } from './types';

const TRIGGER =
  'flex items-center gap-2 w-full min-w-0 max-w-[260px] px-3 py-2 rounded-full bg-transparent text-ink text-left cursor-pointer [transition:background-color_120ms_ease-out] hover:bg-surface-high aria-expanded:bg-surface-high [@media(max-width:640px)]:max-w-[150px] [@media(max-width:640px)]:px-1.5 overflow-hidden';
/** Linha do menu (botão, link ou o cliente em uso). */
const ITEM =
  'flex items-center justify-between gap-3 w-full px-3 py-[9px] rounded-[10px] bg-transparent text-ink font-medium text-left no-underline cursor-pointer disabled:opacity-60 disabled:cursor-progress';
const ITEM_HOVER = 'hover:not-disabled:bg-surface-high';
const ITEM_SMALL = 'flex-none text-muted text-[0.75rem]';
const NOTE = 'px-3 py-2 text-muted text-[0.8125rem]';

/**
 * Seletor do cliente ativo, na barra superior. Mostra o cliente de agora, lista os outros ativos e leva a /clientes.
 * Trocar recarrega a página: todos os dados da tela passam a ser do novo cliente.
 */
export default function ClientSwitcher({ fallbackName }: ClientSwitcherProps) {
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
    <div className="relative min-w-0" ref={wrapRef}>
      <button
        type="button"
        className={TRIGGER}
        onClick={() => {
          setOpen((o) => !o);
          if (status === 'error') void clientsStore.refresh();
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Cliente ativo: ${name}. Trocar de cliente`}
      >
        <span className="flex flex-col min-w-0 leading-[1.2]">
          <strong className="overflow-hidden text-[0.9375rem] font-semibold tracking-[-0.01em] text-ellipsis whitespace-nowrap">{name}</strong>
          <small className="text-muted text-[0.75rem] whitespace-nowrap [@media(max-width:640px)]:hidden">Cliente ativo</small>
        </span>
        <span className="inline-flex flex-none text-muted [@media(max-width:640px)]:hidden" aria-hidden="true">
          {ICON_UNFOLD}
        </span>
      </button>

      {open && (
        <div className="absolute top-[calc(100%_+_8px)] left-0 z-40 flex flex-col gap-0.5 min-w-60 max-w-[min(340px,90vw)] max-h-[min(70vh,420px)] p-1.5 overflow-y-auto border border-line rounded-2xl bg-surface shadow-(--shadow-float)" role="menu" aria-label="Clientes">
          {status === 'error' && (
            <p className={NOTE} role="alert">
              Não foi possível ler os clientes.{' '}
              <button type="button" className="p-0 bg-transparent text-accent-text underline cursor-pointer" onClick={() => void clientsStore.refresh()}>
                Tentar de novo
              </button>
            </p>
          )}
          {status === 'loading' && <p className={NOTE}>Carregando os clientes…</p>}
          {active && (
            <div className={cn(ITEM, 'bg-surface-high cursor-default')} role="menuitem" aria-current="true" tabIndex={-1}>
              <span>{active.nome}</span>
              <small className={cn(ITEM_SMALL, 'text-ok font-semibold')}>Em uso</small>
            </div>
          )}
          {others.map((c) => (
            <button key={c.id} type="button" role="menuitem" className={cn(ITEM, ITEM_HOVER)} disabled={busyId !== null} onClick={() => void pick(c.id)}>
              <span>{c.nome}</span>
              {busyId === c.id && <small className={ITEM_SMALL}>Trocando…</small>}
            </button>
          ))}
          {status === 'ready' && others.length === 0 && <p className={NOTE}>Nenhum outro cliente ativo.</p>}
          {error && (
            <p className={cn(NOTE, 'text-danger')} role="alert">
              {error}
            </p>
          )}
          <Link href="/clientes" role="menuitem" className={cn(ITEM, ITEM_HOVER, 'mt-1 border-t border-line rounded-b-[10px] rounded-t-none text-accent-text font-semibold')} onClick={() => setOpen(false)}>
            Gerenciar clientes
          </Link>
        </div>
      )}
    </div>
  );
}
