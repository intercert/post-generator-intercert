import type { ReactNode } from 'react';

export interface ChipProps {
  kind: 'tipo' | 'agendado' | 'origem' | 'publicado';
  className?: string;
  children: ReactNode;
}
