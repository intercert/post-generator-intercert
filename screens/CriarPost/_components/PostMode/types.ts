import type { Draft } from '../../modes';

export interface PostModeProps {
  draft: Draft;
  onTema: (tema: string) => void;
  onObjetivo: (objetivo: string) => void;
  /** Muda quando chega um link com outro tema ou outro dia. */
  arrival: number;
  /** O post passou a ser deste dia: o endereço acompanha. */
  onDayWritten: (date: string, slot: number) => void;
}
