import type { ReactNode } from 'react';

export interface DemoBannerProps {
  children: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
}
