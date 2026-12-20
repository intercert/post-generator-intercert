import type { ReactNode } from 'react';

export interface PageHeaderProps {
  /** Endereço da tela no menu: dele saem o rótulo de cima e o título. */
  href: string;
  /** Só quando a tela mostra um item aberto (ex.: um pipeline). */
  title?: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}
