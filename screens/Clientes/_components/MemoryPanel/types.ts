export interface MemoryPanelProps {
  /** O cliente aberto é o que está em uso: a memória que a rota lê é a do cliente ativo. */
  inUse: boolean;
  clientName: string;
  /** Troca para este cliente (a memória de um cliente só se vê e se edita enquanto se trabalha com ele). */
  onWork?: () => void;
  /** Avisa que as propostas mudaram (o número no cartão do cliente se atualiza). */
  onChanged: () => void;
}
