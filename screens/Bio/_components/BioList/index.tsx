'use client';

import { useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';
import type { BioView } from '@/lib/capture/types';
import { PUBLIC_NOTE, PUBLIC_TITLE } from '@/styles/publico';
import type { BioListProps } from './types';

export default function BioList({ codigo }: BioListProps) {
  const [view, setView] = useState<BioView | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    apiJson<BioView>(`/api/public/bio/${encodeURIComponent(codigo)}`, { cache: 'no-store' })
      .then((data) => alive && setView(data))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Não foi possível abrir agora.'));
    return () => {
      alive = false;
    };
  }, [codigo]);

  if (error) return <p className={PUBLIC_NOTE} role="alert">{error}</p>;
  if (!view) return <p className={PUBLIC_NOTE} role="status">Abrindo…</p>;

  return (
    <>
      <h1 className={`${PUBLIC_TITLE} text-center`}>{view.empresa ?? 'Links'}</h1>
      {view.links.length === 0 ? (
        <p className={`${PUBLIC_NOTE} text-center`}>Não há links por aqui agora.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {view.links.map((link) => (
            <li key={link.codigo}>
              <a className="block p-4 border border-line rounded-2xl bg-surface text-center font-semibold text-ink no-underline [overflow-wrap:anywhere] hover:border-line-strong" href={`/c/${link.codigo}`}>
                {link.titulo}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
