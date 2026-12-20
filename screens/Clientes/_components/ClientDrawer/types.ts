export interface ClientDrawerProps {
  mode: 'novo' | 'ficha';
  /** Id do cliente aberto (modo ficha). */
  id?: string;
  /** O cliente aberto é o que está em uso agora. */
  inUse?: boolean;
  onClose: () => void;
  /** Avisa que algo mudou no servidor (a lista e o seletor se atualizam). */
  onChanged: () => void;
  onWork?: (id: string) => void;
  /** As propostas de memória que esperam o dono mudaram (o cartão do cliente se atualiza). */
  onMemoryChanged?: () => void;
  /** Abre já na aba Memória. */
  startOnMemory?: boolean;
}
