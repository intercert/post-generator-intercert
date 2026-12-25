import type { ReactNode } from 'react';
import type { TrailController } from '../../use-trail';

export interface TrailProps {
  controller: TrailController;
}

export interface TrailStepViewProps {
  numero: number;
  titulo: string;
  agente: string;
  tom: 'feito' | 'esperando' | 'trabalhando' | 'parado';
  situacao: string;
  children?: ReactNode;
}
