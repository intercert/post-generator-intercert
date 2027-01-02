import type { ReactNode } from 'react';

export interface MoreBoxProps {
  title: string;
  startOpen?: boolean;
  children: ReactNode;
}
