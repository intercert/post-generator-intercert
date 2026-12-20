import { NO_DATA } from '@/styles/conta';
import { formatInt } from '@/lib/format-number';
import type { NumProps } from './types';

/** Um número da Meta ou "sem números": nunca zero no lugar de quem não tem dado. */
export default function Num({ value, format = formatInt }: NumProps) {
  return value === null || value === undefined ? <span className={NO_DATA}>sem números</span> : <>{format(value)}</>;
}
