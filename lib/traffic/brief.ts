// O pedido do dono, validado. Só a margem é opcional. Erros: ApiError 400 em português.
import { ApiError } from '@/lib/api-error';
import { oneLine } from '@/lib/strategy/text';
import { parseNumber } from './calc';
import { TRAFFIC_LIMITS, type TrafficBrief } from './types';

export function parseTrafficBrief(raw: unknown): TrafficBrief {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new ApiError('Envie o pedido do anúncio.', 400);
  const r = raw as Record<string, unknown>;
  const text = (v: unknown, max: number, empty: string, label: string) => {
    const t = typeof v === 'string' ? oneLine(v) : '';
    if (!t) throw new ApiError(empty, 400);
    if (t.length > max) throw new ApiError(`${label} pode ter até ${max} caracteres.`, 400);
    return t;
  };
  const money = (v: unknown, empty: string) => {
    const n = parseNumber(v);
    if (n === null || n > TRAFFIC_LIMITS.valorMax) throw new ApiError(empty, 400);
    return n;
  };

  const brief: TrafficBrief = {
    anunciar: text(r.anunciar, TRAFFIC_LIMITS.anunciar, 'Diga o que você quer anunciar.', 'O que anunciar'),
    verba: money(r.verba, 'Informe a verba por mês, em reais.'),
    preco: money(r.preco, 'Informe o preço de venda, em reais.'),
    regiao: text(r.regiao, TRAFFIC_LIMITS.regiao, 'Diga em que região anunciar.', 'A região')
  };
  if (r.margem !== undefined && r.margem !== null && r.margem !== '') {
    const margem = parseNumber(r.margem);
    if (margem === null || margem > 100) throw new ApiError('A margem é uma porcentagem entre 0 e 100.', 400);
    brief.margem = margem;
  }
  return brief;
}
