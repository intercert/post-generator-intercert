import type { BoostOptions, BoostView } from '@/lib/boost/types';

export interface BoostDialogProps {
  mediaRowId: string;
  titulo: string;
  onClose: () => void;
}

export interface BoostFormProps {
  mediaRowId: string;
  titulo: string;
  options: Extract<BoostOptions, { estado: 'ok' }>;
  onClose: () => void;
  onCreated: (boost: BoostView) => void;
}

export interface ExistingProps {
  boost: BoostView;
  /** Ausente logo depois de criar. */
  onReleased?: () => void;
}
