// Cabeçalho único das telas: grupo do menu, título igual ao nome no menu, uma frase de apoio e as ações da tela.
import type { ReactNode } from 'react';
import { NAV_ITEMS } from '@/lib/nav';

export default function PageHeader({
  href,
  title,
  description,
  actions,
  className = ''
}: {
  /** Endereço da tela no menu: dele saem o rótulo de cima e o título. */
  href: string;
  /** Só quando a tela mostra um item aberto (ex.: um pipeline). */
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  const item = NAV_ITEMS.find((i) => i.href === href);
  return (
    <header className={`flex flex-wrap items-end justify-between gap-x-6 gap-y-3 ${className}`}>
      <div className="min-w-0">
        <p className="text-muted font-mono text-[0.75rem] font-medium tracking-[0.06em] uppercase">{item?.group}</p>
        <h1 className="mt-1 font-display text-[clamp(1.75rem,1.2rem_+_1.6vw,2.25rem)] font-semibold leading-[1.15]">{title ?? item?.label}</h1>
        {description && <p className="mt-1.5 max-w-[46rem] text-muted text-[0.9375rem]">{description}</p>}
      </div>
      {actions}
    </header>
  );
}
