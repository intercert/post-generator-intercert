// Como os números dos anúncios aparecem na tela. Funções puras. O que a Meta não informou vira "—", nunca zero.
import { formatInt } from '@/lib/format-number';

export const NONE = '—';

const TWO_DECIMALS = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const countText = (value: number | null): string => (value === null ? NONE : formatInt(value));

/** Dinheiro na moeda da conta de anúncios; código desconhecido vira número com o código na frente. */
export function moneyText(value: number | null, currency: string): string {
  if (value === null) return NONE;
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(value);
  } catch {
    return `${currency} ${TWO_DECIMALS.format(value)}`;
  }
}

/** A Meta já manda o CTR em porcentagem. */
export const percentText = (value: number | null): string => (value === null ? NONE : `${TWO_DECIMALS.format(value)}%`);

export const roasText = (value: number | null): string => (value === null ? NONE : `${TWO_DECIMALS.format(value)}x`);

/** "2026-12-22" vira "22/12/2026". */
export function dayText(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}
