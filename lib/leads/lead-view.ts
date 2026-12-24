// Como a tela dos leads mostra e lê valores e datas. Puro: sem Next, sem rede, sem banco. "Sem dado" nunca vira zero.
import { isValidDate, type NextActionState } from '@/lib/leads/lead';
import { LEAD_LIMITS } from '@/lib/leads/lead-types';

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** "R$ 1.234,50"; nulo vira `null` para a tela decidir o que escrever ("Sem valor"). */
export function formatMoney(centavos: number | null): string | null {
  return centavos === null ? null : BRL.format(centavos / 100).replace(/ /g, ' ');
}

/** O valor como o dono digita no campo: "1234,50" (sem símbolo nem milhar). */
export function moneyToInput(centavos: number | null): string {
  if (centavos === null) return '';
  const reais = Math.floor(centavos / 100);
  const cents = centavos % 100;
  return cents === 0 ? String(reais) : `${reais},${String(cents).padStart(2, '0')}`;
}

export type MoneyInput = { ok: true; centavos: number | null } | { ok: false; message: string };

/**
 * Lê o que o dono digitou no campo de valor. Aceita "1500", "1.500,50", "R$ 1.500,5" e "1500.50"; vazio quer dizer "sem
 * valor" (`null`). Mais de duas casas, letras e negativo são recusados com uma mensagem.
 */
export function parseMoneyInput(text: string): MoneyInput {
  const raw = text.replace(/R\$/gi, '').replace(/\s/g, '');
  if (raw === '') return { ok: true, centavos: null };
  if (raw.startsWith('-')) return { ok: false, message: 'O valor não pode ser negativo.' };
  let normalized: string;
  if (raw.includes(',')) normalized = raw.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(raw)) normalized = raw.replace(/\./g, '');
  else normalized = raw;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return { ok: false, message: 'Escreva o valor só com números, por exemplo 1500 ou 1.500,50.' };
  const centavos = Math.round(Number(normalized) * 100);
  if (centavos > LEAD_LIMITS.valorMaxCentavos) return { ok: false, message: `O valor passou do máximo de ${formatMoney(LEAD_LIMITS.valorMaxCentavos)}.` };
  return { ok: true, centavos };
}

/** "17/12/2026" (ou "17/12" com `short`); nulo quando a data não é um dia válido. */
export function formatDay(day: string | null, short = false): string | null {
  if (!day || !isValidDate(day)) return null;
  const [y, m, d] = day.split('-');
  return short ? `${d}/${m}` : `${d}/${m}/${y}`;
}

/** A frase da próxima ação no cartão: "Ligar para confirmar, 17/12 (atrasada)". */
export function nextActionText(acao: string | null, day: string | null, state: NextActionState | null): string | null {
  const date = formatDay(day, true);
  if (!acao && !date) return null;
  const when = date ? (state === 'hoje' ? 'hoje' : date) : null;
  const tail = state === 'vencida' ? ' (atrasada)' : '';
  if (acao && when) return `${acao}, ${when}${tail}`;
  return `${acao ?? `Ação em ${when}`}${tail}`;
}

/** "30%" ou "Sem dado". */
export const formatRate = (rate: number | null): string => (rate === null ? 'Sem dado' : `${rate}%`);

/** O valor de uma soma do resumo, ou "Sem dado" quando nenhum lead tem valor. */
export const formatSum = (centavos: number | null): string => formatMoney(centavos) ?? 'Sem dado';

export const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
