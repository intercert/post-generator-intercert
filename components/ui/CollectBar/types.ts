export interface Summary {
  contas: number;
  puladas: number;
  falhas: number;
  gravadas: number;
}

export interface CollectBarProps {
  coletadoEm: string | null;
  onDone: () => void;
}
