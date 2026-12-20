import type { ArtPhase } from '@/lib/agents/art-action-view';
import type { ArtCostEstimate, ArtTaskView } from '@/lib/agents/art-types';

export interface ArtPanelProps {
  phase: ArtPhase;
  arte: ArtTaskView | null;
  estimativa: ArtCostEstimate | null;
  /** Segundos de espera, para marcar a etapa. */
  seconds: number;
  confirming: boolean;
  error: string | null;
  /** Quantos slides tem o rascunho; 0 quando não é carrossel. */
  slides?: number;
  /** O slide que o dono pediu para refazer; nulo quando é tudo o que falta. */
  only?: number | null;
  onAsk: (slide?: number) => void;
  onConfirm: () => void;
  onCancel: () => void;
  /** Na própria tela de Aprovações: não há link para ela, só o aviso. */
  inInbox?: boolean;
}
