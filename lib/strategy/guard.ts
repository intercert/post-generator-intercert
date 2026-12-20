// Trava contra dado inventado: o plano da IA só pode citar preço, percentual, data, link, urgência e desconto que o dono
// informou no pedido ou que estão nos fatos oficiais da marca. Na dúvida, recusa (quem chama cai no modelo padrão).
import { DEFAULT_BRAND, type Brand } from '@/lib/brand';
import { factsOfBusinessText } from '@/lib/business/text';
import { BRIEF_FIELDS } from '@/lib/strategy/brief';
import type { StrategyBrief } from '@/lib/strategy/types';

const URL_TOKEN = /(?:https?:\/\/|www\.)[^\s,;)"'”\]]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|br|io|app|me|ly|dev|co)\b(?:\/[^\s,;)"'”\]]*)?/gi;
const NUMBER = String.raw`\d+(?:[.,]\d+)*`;
const MONEY = new RegExp(String.raw`R\$\s*(${NUMBER})|(${NUMBER})\s*(?:mil\s+)?reais`, 'gi');
const PERCENT = new RegExp(String.raw`(${NUMBER})\s*(?:%|por cento)`, 'gi');
const DATE = /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b|\bdia \d{1,2} de [a-zç]+/gi;
const DEADLINE = /(?:até|só|somente) (?:o |a )?(?:dia \d{1,2}|hoje|amanhã|sexta|sábado|domingo|segunda|terça|quarta|quinta|fim d[aoe])|por tempo limitado|últim[ao]s? (?:vagas|unidades|dias|horas)/gi;
const PROMISE = /resultados? garantid|vendas? garantid|\b\d+\s?x (?:mais|de retorno)/i;
const DISCOUNT_SOURCE = /descont|promo|cupom|condiç[ãa]o especial/i;
const DISCOUNT_CLAIM = /com desconto|desconto (?:especial|exclusivo|imperd)|cupom|promoç[ãa]o (?:especial|exclusiva|imperd|relâmpago)/i;

const normUrl = (u: string) => u.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[./]+$/, '');
/** "1.234,50" e "1234,5" viram o mesmo valor. */
const normNumber = (n: string) => String(Number(n.replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.')));
const numbersOf = (re: RegExp, s: string) => [...s.matchAll(re)].map((m) => normNumber(m[1] ?? m[2]));
const lower = (s: string) => s.toLowerCase().replace(/\s+/g, ' ');

export interface Sources {
  urls: Set<string>;
  money: Set<string>;
  percent: Set<string>;
  /** Todo o texto informado, em minúsculas, para datas e expressões de prazo. */
  text: string;
  hasDiscount: boolean;
  hasDeadline: boolean;
}

export function sourcesOf(brief: StrategyBrief, brand: Brand, ficha = ''): Sources {
  const facts = [brief.intencao, ...BRIEF_FIELDS.map((k) => brief[k] ?? ''), brand.conhecimento, factsOfBusinessText(ficha)];
  if (brand.site !== DEFAULT_BRAND.site) facts.push(brand.site);
  const text = facts.join(' \n ');
  const bare = (value: string | undefined) => (value?.match(new RegExp(NUMBER, 'g')) ?? []).map(normNumber);
  return {
    urls: new Set([...(text.match(URL_TOKEN) ?? []), ...(brief.link ? [brief.link] : [])].map(normUrl)),
    money: new Set([...numbersOf(MONEY, text), ...bare(brief.preco), ...bare(brief.desconto), ...bare(brief.verba)]),
    percent: new Set([...numbersOf(PERCENT, text), ...bare(brief.desconto)]),
    text: lower(text),
    hasDiscount: Boolean(brief.desconto) || DISCOUNT_SOURCE.test(text),
    hasDeadline: Boolean(brief.prazo)
  };
}

/** Verdadeiro se o texto cita link, valor, percentual, data, prazo ou promessa que ninguém informou. */
export function inventsData(value: string, s: Sources, options: { budget?: boolean } = {}): boolean {
  if ((value.match(URL_TOKEN) ?? []).some((u) => !s.urls.has(normUrl(u)))) return true;
  // A verba é uma sugestão (estimativa), então pode trazer valor em reais
  if (!options.budget && numbersOf(MONEY, value).some((n) => !s.money.has(n))) return true;
  if (numbersOf(PERCENT, value).some((n) => !s.percent.has(n))) return true;
  if ((value.match(DATE) ?? []).some((d) => !s.text.includes(lower(d)))) return true;
  if (!s.hasDeadline && (value.match(DEADLINE) ?? []).some((d) => !s.text.includes(lower(d)))) return true;
  return PROMISE.test(value);
}

/** Para textos que vão ao público: anuncia desconto quando ninguém informou um. */
export function inventsDiscount(value: string, s: Sources): boolean {
  return !s.hasDiscount && DISCOUNT_CLAIM.test(value);
}
