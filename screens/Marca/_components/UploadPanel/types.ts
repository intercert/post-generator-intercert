import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { ProviderKey } from '@/hooks/use-providers';
import type { Provider, Upload } from '../../types';

export interface UploadPanelProps {
  configured: boolean;
  uploads: Upload[];
  setUploads: Dispatch<SetStateAction<Upload[]>>;
  fileRef: RefObject<HTMLInputElement | null>;
  reading: boolean;
  analyzing: boolean;
  error: string | null;
  available: Record<ProviderKey, boolean>;
  activeProvider: Provider;
  onFiles: (files: FileList | null) => void;
  onProvider: (provider: Provider) => void;
  onAnalyze: () => void;
  onBack: () => void;
}
