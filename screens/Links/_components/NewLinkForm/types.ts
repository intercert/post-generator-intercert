import type { LinkView } from '@/lib/capture/types';

export interface NewLinkFormProps {
  temWhatsapp: boolean;
  onCreated: (link: LinkView) => Promise<void>;
  /** Sem ele não há o que cancelar (o primeiro link). */
  onCancel?: () => void;
}
