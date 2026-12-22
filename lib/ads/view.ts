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

/** O que dizer quando o período não tem anúncio. "Escolha um período maior" só faz sentido em "Hoje". */
export function emptyPeriodHint(desde: string, ate: string): string {
  return desde === ate
    ? 'Se a campanha começou há pouco, espere algumas horas ou escolha um período maior.'
    : 'Se a campanha começou há pouco, espere algumas horas. Se ela já devia estar no ar, confira no Gerenciador de Anúncios se está ativa e se é desta conta de anúncios.';
}

/**
 * A Meta devolveu eventos do Pixel mas diz que o último foi antes do intervalo pedido: as datas não batem. A folga de
 * um dia cobre a diferença de fuso.
 */
export function pixelDatesDisagree(ultimoEvento: string | null, desde: string, total: number): boolean {
  if (!ultimoEvento || total === 0) return false;
  const last = Date.parse(ultimoEvento);
  return Number.isFinite(last) && last < Date.parse(`${desde}T00:00:00Z`) - 24 * 60 * 60 * 1000;
}

/** "2026-12-22" vira "22/12/2026". */
export function dayText(day: string): string {
  const [y, m, d] = day.split('-');
  return `${d}/${m}/${y}`;
}

/** Largura da barra em % do maior valor. O que existe nunca some (mínimo de 2%); nulo ou zero não desenha. */
export function barPercent(value: number | null, max: number): number {
  return value === null || value <= 0 || max <= 0 ? 0 : Math.max(2, Math.min(100, (value / max) * 100));
}

/** "12 de cada 100" de um passo para o outro; nulo quando falta um dos lados. */
export function stepText(value: number | null, before: number | null, what: string): string | null {
  if (value === null || !before) return null;
  const n = (value / before) * 100;
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: n < 10 ? 1 : 0 }).format(n)} de cada 100 ${what}`;
}
