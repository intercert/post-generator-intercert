import type { ReactNode } from 'react';

export interface FieldProps {
  label: string;
  children: ReactNode;
  grow?: string;
}
