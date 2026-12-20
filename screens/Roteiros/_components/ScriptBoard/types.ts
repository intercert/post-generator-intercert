import type { ReactNode } from 'react';
import type { VideoView } from '@/lib/video/types';

export interface FactProps {
  label: string;
  children: ReactNode;
}

export interface ScriptBoardProps {
  roteiro: VideoView;
  onDelete: () => void;
}
