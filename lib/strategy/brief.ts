// O pedido do dono, validado. Só a intenção é obrigatória; campo vazio fica de fora. Erros: ApiError 400 em português.
import { ApiError } from '@/lib/api-error';
import { oneLine } from '@/lib/strategy/text';
import { STRATEGY_LIMITS, type StrategyBrief } from '@/lib/strategy/types';

export const BRIEF_FIELDS = ['produto', 'preco', 'desconto', 'prazo', 'link', 'verba', 'canais'] as const;

const LABEL: Record<(typeof BRIEF_FIELDS)[number], string> = {
  produto: 'O produto',
  preco: 'O preço',
  desconto: 'O desconto',
  prazo: 'O prazo',
  link: 'O link',
  verba: 'A verba',
  canais: 'O campo de canais'
};

export function parseStrategyBrief(raw: unknown): StrategyBrief {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new ApiError('Envie o pedido da estratégia.', 400);
  const r = raw as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === 'string' ? oneLine(v) : '');

  const intencao = text(r.intencao);
  if (!intencao) throw new ApiError('Diga o que você quer conseguir com a estratégia.', 400);
  if (intencao.length > STRATEGY_LIMITS.intencao) throw new ApiError(`A intenção pode ter até ${STRATEGY_LIMITS.intencao} caracteres.`, 400);

  const brief: StrategyBrief = { intencao };
  for (const key of BRIEF_FIELDS) {
    const value = text(r[key]);
    if (value.length > STRATEGY_LIMITS.campo) throw new ApiError(`${LABEL[key]} pode ter até ${STRATEGY_LIMITS.campo} caracteres.`, 400);
    if (value) brief[key] = value;
  }
  return brief;
}
