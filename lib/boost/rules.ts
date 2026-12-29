// Regras puras do "Impulsionar": datas, teto, total e conferência do pedido. Sem banco, rede nem Next (a tela também usa).
import { ApiError } from '@/lib/api-error';
import {
  BOOST_DEFAULT_MAX_DAILY_CENTS,
  BOOST_GENDERS,
  BOOST_MAX_AGE,
  BOOST_MAX_DAYS,
  BOOST_MIN_AGE,
  BOOST_MIN_DAILY_CENTS,
  BOOST_MIN_DAYS,
  type BoostGender,
  type BoostInput
} from '@/lib/boost/types';

const DAY = 24 * 60 * 60 * 1000;
/** O Brasil não tem horário de verão desde 2019: Brasília é sempre -03:00. */
const OFFSET = '-0300';

/** Teto diário em centavos. Valor ausente ou ilegível volta ao padrão conservador, nunca a "sem teto". */
export function maxDailyCents(env: Record<string, string | undefined> = process.env): number {
  const raw = env.BOOST_MAX_DAILY_CENTS?.trim();
  if (!raw || !/^\d+$/.test(raw)) return BOOST_DEFAULT_MAX_DAILY_CENTS;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= BOOST_MIN_DAILY_CENTS ? value : BOOST_DEFAULT_MAX_DAILY_CENTS;
}

export const formatBRL = (cents: number): string => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function todayBR(now: Date): string {
  return new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function addDays(day: string, amount: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + amount * DAY).toISOString().slice(0, 10);
}

const isDay = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && addDays(value, 0) === value;

/** Dias contados com o primeiro e o último. */
export const daysBetween = (inicio: string, fim: string): number => Math.round((Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) / DAY) + 1;

export const startTime = (day: string): string => `${day}T00:00:00${OFFSET}`;
export const endTime = (day: string): string => `${day}T23:59:59${OFFSET}`;

/** O máximo que a campanha pode gastar: vira o `lifetime_budget` do conjunto, que a Meta não ultrapassa. */
export const totalCents = (dailyCents: number, inicio: string, fim: string): number => dailyCents * daysBetween(inicio, fim);

const bad = (message: string): never => {
  throw new ApiError(message, 400);
};

const integer = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value);

/**
 * Lê e confere o pedido de criação. Exige a confirmação do dono (`confirmo`), a declaração sobre categorias especiais e
 * o total que ele viu na tela, que tem de bater com o calculado aqui.
 */
export function parseBoostInput(body: Record<string, unknown>, now: Date, teto: number): BoostInput {
  const text = (value: unknown, max: number) => (typeof value === 'string' && value.length > 0 && value.length <= max && /^[\w-]+$/.test(value) ? value : null);
  const midia = text(body.midia, 40) ?? bad('Escolha o post que vai ser impulsionado.');
  const chave = text(body.chave, 64) ?? bad('Pedido sem identificação. Feche a janela e tente de novo.');

  const diarioCentavos = integer(body.diarioCentavos) ? body.diarioCentavos : bad('Informe o orçamento diário em centavos, sem fração.');
  if (diarioCentavos < BOOST_MIN_DAILY_CENTS) bad(`O orçamento diário mínimo é ${formatBRL(BOOST_MIN_DAILY_CENTS)}.`);
  if (diarioCentavos > teto) bad(`O orçamento diário passa do teto do sistema, que é ${formatBRL(teto)}.`);

  const inicio = isDay(body.inicio) ? body.inicio : bad('A data de início não é um dia válido.');
  const fim = isDay(body.fim) ? body.fim : bad('A data de término é obrigatória.');
  const amanha = addDays(todayBR(now), 1);
  if (inicio < amanha) bad('O início precisa ser a partir de amanhã.');
  if (inicio > addDays(amanha, BOOST_MAX_DAYS)) bad(`O início pode ser no máximo daqui a ${BOOST_MAX_DAYS} dias.`);
  const dias = daysBetween(inicio, fim);
  if (dias < BOOST_MIN_DAYS) bad(`A campanha precisa durar pelo menos ${BOOST_MIN_DAYS} dias.`);
  if (dias > BOOST_MAX_DAYS) bad(`A campanha pode durar no máximo ${BOOST_MAX_DAYS} dias.`);

  const { idadeMin, idadeMax } = body;
  if (!integer(idadeMin) || !integer(idadeMax) || idadeMin < BOOST_MIN_AGE || idadeMax > BOOST_MAX_AGE || idadeMin > idadeMax) {
    return bad(`A faixa de idade vai de ${BOOST_MIN_AGE} a ${BOOST_MAX_AGE} anos.`);
  }
  const genero = (BOOST_GENDERS as readonly unknown[]).includes(body.genero) ? (body.genero as BoostGender) : bad('Escolha o gênero do público.');

  let linkCodigo: string | null = null;
  if (body.linkCodigo !== undefined && body.linkCodigo !== null && body.linkCodigo !== '') linkCodigo = text(body.linkCodigo, 16) ?? bad('O link rastreado não é válido.');

  if (body.categoriaConfirmada !== true) {
    bad('Confirme que o post não trata de crédito, emprego, moradia, política, eleições, temas sociais nem jogos. Esses anúncios têm regras próprias: crie no Gerenciador de Anúncios.');
  }
  if (body.confirmo !== true) bad('Falta confirmar a criação.');
  if (body.totalConfirmadoCentavos !== totalCents(diarioCentavos, inicio, fim)) bad('O total confirmado não confere com o pedido. Revise o resumo e confirme de novo.');

  return { midia, chave, diarioCentavos, inicio, fim, idadeMin, idadeMax, genero, linkCodigo };
}
