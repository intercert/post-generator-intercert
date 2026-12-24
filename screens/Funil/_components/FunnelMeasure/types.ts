import type { ReactNode } from 'react';
import type { postOptions } from '@/lib/agents/funnel-results-view';
import type { FunnelResults, PieceResult } from '@/lib/agents/funnel-results-types';
import type { FunnelPieceView, FunnelView } from '@/lib/agents/funnel-types';

export type SavedPost = { date: string; slot: number; titulo: string };

export interface MeasureValue {
  funnelId: string;
  /** Os resultados do funil aberto; nulos enquanto carrega ou se deu erro. */
  results: FunnelResults | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
  pieceResult: (pieceId: string) => PieceResult | null;
  /** Os posts salvos da empresa, prontos para o seletor; nulos até alguém abrir o seletor. */
  posts: ReturnType<typeof postOptions> | null;
  postsError: string | null;
  loadPosts: () => void;
  /** Posts (dia:posição) já ligados a uma peça DESTE funil, com o título da peça. */
  used: Map<string, string>;
  /** Liga ou desliga; devolve a mensagem de erro, ou nulo se deu certo. */
  link: (pieceId: string, post: { date: string; slot: number } | null) => Promise<string | null>;
}

export interface FunnelMeasureProviderProps {
  funil: FunnelView;
  onPieceChange: (piece: FunnelPieceView) => void;
  children: ReactNode;
}
