import type { AgentId } from '@/lib/agents/roster';

export const COLORS: Record<AgentId, string> = {
  estrategista: '#ff9a3d',
  redator: '#35d6a4',
  'diretor-de-arte': '#a98bff',
  'revisor-de-marca': '#ff6f91',
  'gerente-de-publicacao': '#ffd23d',
  analista: '#4fb6ff',
  'arquiteto-de-funil': '#c5e860'
};

/** Onde fica cada mesa no desenho (centro do tampo, em coordenadas do viewBox). */
export const PLACES: Record<AgentId, readonly [number, number]> = {
  estrategista: [800, 390],
  redator: [490, 500],
  'diretor-de-arte': [1110, 500],
  'revisor-de-marca': [800, 630],
  'gerente-de-publicacao': [300, 690],
  analista: [1330, 660],
  'arquiteto-de-funil': [720, 885]
};

export type Point = readonly [number, number];

export const iso = (x: number, y: number, z = 0): Point => [800 + (x - y) * 0.866, 170 + (x + y) * 0.5 - z];

export const points = (list: Point[]) => list.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
