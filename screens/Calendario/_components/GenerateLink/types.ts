import type { ReactNode } from 'react';
import type { EntryStatus, Slot } from '@/lib/calendar';

export interface GenerateLinkProps {
  date: string;
  slot: Slot;
  status?: EntryStatus;
  className: string;
  children: ReactNode;
}
