import type { ReactNode } from 'react';

export interface RowsProps<T> {
  title: string;
  hint: string;
  add: string;
  items: T[];
  max: number;
  empty: T;
  onChange: (items: T[]) => void;
  render: (item: T, change: (patch: Partial<T>) => void) => ReactNode;
}
