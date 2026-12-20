'use client';

import { useState } from 'react';
import ConfirmDelete from './ConfirmDelete';
import { CARD, HINT, btn } from './ui';

export interface SavedEntry {
  id: string;
  titulo: string;
  createdAt: string;
}

/** Lista do que está salvo, com abrir e excluir (com confirmação). */
export default function SavedList({
  title,
  warning,
  items,
  openId,
  disabled,
  onOpen,
  onDelete
}: {
  title: string;
  /** O que a confirmação explica antes de apagar. */
  warning: string;
  items: SavedEntry[];
  openId: string | null;
  disabled: boolean;
  onOpen: (id: string) => void;
  onDelete: (id: string) => Promise<unknown>;
}) {
  const [deleting, setDeleting] = useState<SavedEntry | null>(null);
  if (items.length === 0) return null;
  return (
    <section className={`${CARD} gap-2.5`} aria-label={title}>
      <h2 className="font-display text-[1.0625rem] font-semibold">{title}</h2>
      <ul className="flex flex-col gap-2 m-0 p-0 list-none max-h-80 overflow-auto">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-2">
            <span className="flex-1 basis-48 min-w-0 [overflow-wrap:anywhere]">
              <span className="block text-[0.9375rem] font-semibold">{item.titulo}</span>
              <span className={HINT}>{new Date(item.createdAt).toLocaleDateString('pt-BR')}</span>
            </span>
            <button type="button" className={btn('quiet', 'sm')} disabled={disabled} aria-current={openId === item.id ? 'true' : undefined} onClick={() => onOpen(item.id)}>
              {openId === item.id ? 'Aberto' : 'Abrir'}
            </button>
            <button type="button" className={btn('danger', 'sm')} disabled={disabled} aria-label={`Excluir ${item.titulo}`} onClick={() => setDeleting(item)}>
              Excluir
            </button>
          </li>
        ))}
      </ul>
      {deleting && (
        <ConfirmDelete title="Excluir?" text={`“${deleting.titulo}”: ${warning}`} onClose={() => setDeleting(null)} onConfirm={() => onDelete(deleting.id)} />
      )}
    </section>
  );
}
