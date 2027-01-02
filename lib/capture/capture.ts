// Regras puras da captura: sortear e conferir códigos, ler o que o dono e o visitante mandam e montar o endereço do
// WhatsApp. Sem banco, sem Next e sem rede.
import { randomInt } from 'node:crypto';
import { ApiError } from '@/lib/api-error';
import { MAX_POSTS_PER_DAY } from '@/lib/calendar';
import { cleanLine, cleanNotes, isValidDate } from '@/lib/leads/lead';
import { LEAD_LIMITS, type LeadOrigin } from '@/lib/leads/lead-types';
import { CAPTURE_LIMITS, LINK_DESTINATIONS, LINK_ORIGINS, type CaptureConfigEdit, type LinkDestination, type LinkInput, type LinkOrigin } from '@/lib/capture/types';

/** Sem letras parecidas com números e só minúsculas: a comparação do MySQL não diferencia maiúsculas. */
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const CODE_LENGTH = 10;

export const newCode = (): string => Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const isCode = (value: unknown): value is string => typeof value === 'string' && value.length === CODE_LENGTH && [...value].every((c) => ALPHABET.includes(c));

const bad = (message: string): never => {
  throw new ApiError(message, 400);
};

const asObject = (raw: unknown): Record<string, unknown> =>
  typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : bad('Envie os dados como um objeto JSON.');

/** Uma linha de texto: vazia vira ''; grande demais é recusada (nunca cortada). */
function line(value: unknown, label: string, max: number): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return bad(`${label} precisa ser um texto.`);
  const text = cleanLine(value);
  return text.length > max ? bad(`${label} passou de ${max} caracteres. Encurte o texto.`) : text;
}

const oneOf = <T extends string>(value: unknown, list: readonly T[], message: string): T =>
  typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : bad(message);

function id(value: unknown, message: string): string {
  return typeof value === 'string' && value.length > 0 && value.length <= 40 && /^[\w-]+$/.test(value) ? value : bad(message);
}

export function parseLinkInput(raw: unknown): LinkInput {
  const body = asObject(raw);
  const titulo = line(body.titulo, 'O título', CAPTURE_LIMITS.titulo) || bad('Dê um título ao link. Ele aparece para quem o abrir.');
  const destino: LinkDestination = body.destino === undefined ? 'formulario' : oneOf(body.destino, LINK_DESTINATIONS, 'O destino não é uma das opções.');
  const origem: LinkOrigin = oneOf(body.origem, LINK_ORIGINS, 'A origem não é uma das opções.');
  const input: LinkInput = { titulo, destino, origem, date: null, slot: null, funnelId: null, pieceId: null, naBio: body.naBio === true };

  if (destino === 'site') input.url = siteAddress(body.url);
  if (origem === 'post' || origem === 'story') {
    const date = typeof body.date === 'string' ? body.date.trim() : '';
    if (date) {
      input.date = isValidDate(date) ? date : bad('A data não é um dia válido.');
      const slot = body.slot === undefined || body.slot === null || body.slot === '' ? 1 : Number(body.slot);
      input.slot = Number.isInteger(slot) && slot >= 1 && slot <= MAX_POSTS_PER_DAY ? slot : bad(`A posição no dia vai de 1 a ${MAX_POSTS_PER_DAY}.`);
    } else if (origem === 'post') bad('Escolha o dia do post.');
  }
  if (origem === 'funil') {
    input.funnelId = id(body.funnelId, 'Escolha o funil.');
    input.pieceId = id(body.pieceId, 'Escolha a peça do funil.');
  }
  return input;
}

/** O endereço do site do dono: só https, sem usuário e senha. */
function siteAddress(value: unknown): string {
  const text = line(value, 'O endereço do site', CAPTURE_LIMITS.politicaUrl);
  let url: URL | null = null;
  try {
    url = new URL(text);
  } catch {
    url = null;
  }
  return url && url.protocol === 'https:' && !url.username && !url.password ? url.href : bad('Informe o endereço do site começando com https://.');
}

/** O endereço de compra com o código do link: o site guarda o `ic` no pedido e o devolve quando a venda acontece. */
export function siteUrlOf(url: string, codigo: string, origem: LinkOrigin): string {
  const target = new URL(url);
  target.searchParams.set('ic', codigo);
  target.searchParams.set('utm_source', 'intercert');
  target.searchParams.set('utm_medium', origem);
  target.searchParams.set('utm_campaign', codigo);
  return target.href;
}

/** O número como vai para o wa.me: só dígitos. Sem o código do país (10 ou 11 dígitos e sem "+"), é do Brasil. */
export function normalizeWhatsapp(value: unknown): string | null {
  const text = line(value, 'O número de WhatsApp', 40);
  if (!text) return null;
  if (!/^\+?[\d\s().-]+$/.test(text)) return bad('Escreva o WhatsApp só com números, com o DDD.');
  let digits = text.replace(/\D/g, '');
  if (!text.startsWith('+') && (digits.length === 10 || digits.length === 11)) digits = `55${digits}`;
  return digits.length >= 10 && digits.length <= 15 ? digits : bad('Escreva o WhatsApp com o DDD, por exemplo (11) 91234-5678.');
}

export function parseConfigEdit(raw: unknown): CaptureConfigEdit {
  const body = asObject(raw);
  const aceite = body.aceiteTexto === undefined || body.aceiteTexto === null ? '' : typeof body.aceiteTexto === 'string' ? cleanNotes(body.aceiteTexto) : bad('O texto do aceite precisa ser um texto.');
  if (aceite.length > CAPTURE_LIMITS.aceite) bad(`O texto do aceite passou de ${CAPTURE_LIMITS.aceite} caracteres.`);
  const politica = line(body.politicaUrl, 'O endereço da política', CAPTURE_LIMITS.politicaUrl);
  if (politica) {
    let ok = false;
    try {
      ok = ['https:', 'http:'].includes(new URL(politica).protocol);
    } catch {
      ok = false;
    }
    if (!ok) bad('O endereço da política precisa começar com https://.');
  }
  return { whatsapp: normalizeWhatsapp(body.whatsapp), aceiteTexto: aceite || null, politicaUrl: politica || null };
}

export interface FormInput {
  nome: string;
  contato: string;
}

/** WhatsApp (10 a 15 dígitos) ou e-mail. */
export function isContact(value: string): boolean {
  if (value.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
  const digits = value.replace(/\D/g, '').length;
  return /^\+?[\d\s().-]+$/.test(value) && digits >= 10 && digits <= 15;
}

/** O formulário público: nome, WhatsApp ou e-mail e o aceite marcado. O resto do corpo é ignorado (a origem vem do link). */
export function parseForm(raw: unknown): FormInput {
  const body = asObject(raw);
  const nome = line(body.nome, 'O nome', LEAD_LIMITS.nome) || bad('Escreva o seu nome.');
  const contato = line(body.contato, 'O contato', LEAD_LIMITS.contato);
  if (!contato || !isContact(contato)) bad('Escreva um WhatsApp com DDD ou um e-mail válido.');
  if (body.aceite !== true) bad('Marque o aceite para podermos falar com você.');
  return { nome, contato };
}

export const whatsappMessage = (titulo: string, codigo: string): string => `Olá! Vim pelo link "${titulo}" (código ${codigo}) e quero saber mais.`;

export const whatsappUrl = (numero: string, titulo: string, codigo: string): string =>
  `https://wa.me/${numero.replace(/\D/g, '')}?text=${encodeURIComponent(whatsappMessage(titulo, codigo))}`;

/** De onde o lead veio, pelas palavras do CRM; vem sempre do link, nunca do visitante. */
export function leadOriginOf(origem: LinkOrigin): LeadOrigin {
  return ({ post: 'post', story: 'post', funil: 'funil', anuncio: 'anuncio', avulso: 'link' } as const)[origem];
}
