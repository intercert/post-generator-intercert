import type { Mode } from '../../modes';

export interface ModePickerProps {
  /** `null` enquanto o endereço não foi lido. */
  mode: Mode | null;
  onMode: (mode: Mode) => void;
}
