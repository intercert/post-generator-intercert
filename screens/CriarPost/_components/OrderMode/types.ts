import type { BriefingFormat } from '@/lib/agents/order-types';
import type { Draft } from '../../modes';

export interface OrderModeProps {
  draft: Draft;
  formato: BriefingFormat | '';
  onTema: (tema: string) => void;
  onObjetivo: (objetivo: string) => void;
  onFormato: (formato: BriefingFormat | '') => void;
  /** O pedido foi entregue: o que foi enviado pode sair dos campos. */
  onSent: (sent: Draft) => void;
}
