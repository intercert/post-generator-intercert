import type { ReactNode } from 'react';

export interface PanelProps {
  loading: boolean;
  error: string;
  /** A lista já foi lida pelo menos uma vez. */
  ready: boolean;
  avisos: string[];
  total: number;
  empty: string;
  onReload: () => void;
  children: ReactNode;
}
