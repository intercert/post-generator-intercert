'use client';

import { useState } from 'react';
import { FOCUS_RING } from '@/styles/agencia';
import type { MoreBoxProps } from './types';

/** O que é opcional fica fechado: só é montado (e só lê dados) depois que a pessoa abre. */
export default function MoreBox({ title, startOpen = false, children }: MoreBoxProps) {
  const [open, setOpen] = useState(startOpen);
  return (
    <section className="flex flex-col gap-4 min-w-0">
      <button
        type="button"
        className={`flex items-center justify-between gap-3 px-4 py-3 border border-line rounded-(--radius-control) bg-surface text-ink text-left font-semibold cursor-pointer hover:border-accent-text ${FOCUS_RING}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {title}
        <span aria-hidden="true" className="text-muted">
          {open ? '−' : '+'}
        </span>
      </button>
      {open && children}
    </section>
  );
}
