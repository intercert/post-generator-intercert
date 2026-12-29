import type { CaixaKind } from '@/lib/inbox-social/types';

export interface ItemActionsProps {
  kind: CaixaKind;
  autor: string;
  texto: string;
  jaELead: boolean;
  situacao: 'pendente' | 'respondido' | 'marcado';
  /** Chave da marca de "não precisa responder". */
  chave: string;
  onChanged: () => void;
}
