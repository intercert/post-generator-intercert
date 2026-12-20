import type { ReactNode } from 'react';
import type { Competitor, ResearchPoint, ResearchSource, ResearchView } from '@/lib/research/types';

export interface RefsProps {
  ns: number[];
  fontes: ResearchSource[];
}

export interface SectionProps {
  title: string;
  children: ReactNode;
}

export interface PointsProps {
  title: string;
  itens: ResearchPoint[];
  fontes: ResearchSource[];
}

export interface CompetitorCardProps {
  c: Competitor;
  fontes: ResearchSource[];
}

export interface ResearchReportProps {
  pesquisa: ResearchView;
  onDelete: () => void;
}
