// Como as telas mostram os resultados: o que não dá para saber vira "Sem dado", nunca zero.
import { formatMoney } from '@/lib/leads/lead-view';

export const countText = (n: number | null): string => (n === null ? 'Sem dado' : String(n));
export const valueText = (centavos: number | null): string => formatMoney(centavos) ?? 'Sem dado';
