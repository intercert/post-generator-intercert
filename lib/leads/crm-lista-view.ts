// Como os leads lidos do CRM aparecem nas telas. Funções puras.
import type { CrmLead } from './crm-lista';

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

// O CRM grava o que foi digitado com FILTER_SANITIZE_SPECIAL_CHARS: aspas, <, & e quebras de linha chegam como entidades
export function decodeText(value: string): string {
  return value
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (entity, code: string) => {
      if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? entity;
      const point = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isInteger(point) && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    })
    .replace(/\r\n?/g, '\n');
}

export type NoteLine = { label?: string; value: string };

const BLOCK_TAGS = /<\/?(?:ul|ol|li|p|br|div|table|tr|h[1-6])\b[^>]*>/gi;
const INLINE_TAGS = /<\/?(?:b|strong|i|em|u|span|a|font|td|th|tbody)\b[^>]*>/gi;
const BOLD = /<(b|strong)\b[^>]*>([\s\S]*?)<\/\1>/gi;

// Boa parte das anotações é HTML (lista de "Campo: valor"). A tela nunca renderiza esse HTML: só extrai o texto
export function noteLines(notes: string | undefined): NoteLine[] {
  const text = notes ?? '';
  const html = new RegExp(`${BLOCK_TAGS.source}|${INLINE_TAGS.source}`, 'i').test(text);
  if (!html) return text.trim() ? [{ value: text.trim() }] : [];
  const clean = (part: string) => decodeText(part.replace(INLINE_TAGS, '')).replace(/\s+/g, ' ').trim();
  return text
    .replace(BOLD, '\uE000$2\uE001')
    .replace(BLOCK_TAGS, '\n')
    .split('\n')
    .map((line): NoteLine => {
      const labeled = line.match(/^\s*\uE000([^\uE001]*)\uE001(.*)$/);
      if (!labeled) return { value: clean(line.replace(/[\uE000\uE001]/g, '')) };
      const label = clean(labeled[1]!).replace(/\s*:$/, '');
      const value = clean(labeled[2]!.replace(/[\uE000\uE001]/g, '')).replace(/^:\s*/, '');
      return label && value ? { label, value } : { value: label || value };
    })
    .filter((line) => line.value);
}

const WON = ['1', 'true', 's', 'sim'];
const DAY_MS = 86_400_000;

export const isWon = (lead: CrmLead): boolean => WON.includes((lead.lead_ganho ?? '').toLowerCase());

const dateParts = (value: string | undefined) => value?.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/) ?? null;

export function formatDate(value: string | undefined): string {
  const p = dateParts(value);
  return p ? `${p[3]}/${p[2]}/${p[1]}` : '—';
}

export function formatDateTime(value: string | undefined): string {
  const p = dateParts(value);
  return p?.[4] ? `${formatDate(value)} às ${p[4]}:${p[5]}` : formatDate(value);
}

export function daysAgo(value: string | undefined, now: Date): number | null {
  const p = dateParts(value);
  if (!p) return null;
  const then = Date.UTC(Number(p[1]), Number(p[2]) - 1, Number(p[3]));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - then) / DAY_MS);
}

export function ageLabel(value: string | undefined, now: Date): string | null {
  const days = daysAgo(value, now);
  if (days === null || days < 0) return null;
  if (days === 0) return 'hoje';
  return days === 1 ? 'ontem' : `há ${days} dias`;
}

export function initials(name: string | undefined): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const last = words.length > 1 ? words[words.length - 1]![0]! : '';
  return `${words[0]![0]}${last}`.toUpperCase();
}

export function formatPhone(phone: string | undefined): string | undefined {
  const digits = (phone ?? '').trim();
  const local = /^55\d{10,11}$/.test(digits) ? digits.slice(2) : digits;
  if (!/^\d{10,11}$/.test(local)) return phone;
  return `(${local.slice(0, 2)}) ${local.slice(2, -4)}-${local.slice(-4)}`;
}

function brazilNumber(phone: string | undefined): string | null {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits.startsWith('55') && (digits.length === 12 || digits.length === 13) ? digits : null;
}

export function whatsappHref(phone: string | undefined): string | null {
  const number = brazilNumber(phone);
  return number ? `https://wa.me/${number}` : null;
}

export function telHref(phone: string | undefined): string | null {
  const number = brazilNumber(phone);
  return number ? `tel:+${number}` : null;
}

export function mailHref(email: string | undefined): string | null {
  return email && /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(email) ? `mailto:${email}` : null;
}

export const newestFirst = (leads: readonly CrmLead[]): CrmLead[] => [...leads].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''));

export type CrmSituation = 'todos' | 'ganhos' | 'nao-ganhos';

const plain = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function filterCrm(leads: readonly CrmLead[], query: string, situation: CrmSituation): CrmLead[] {
  const text = plain(query.trim());
  const digits = /^[\d\s()+-]+$/.test(text) ? text.replace(/\D/g, '') : '';
  return leads.filter((lead) => {
    if (situation !== 'todos' && isWon(lead) !== (situation === 'ganhos')) return false;
    if (!text) return true;
    if (digits && (lead.telefone ?? '').replace(/\D/g, '').includes(digits)) return true;
    return [lead.nome, lead.email, lead.telefone, lead.nome_usuario, lead.interesses].some((value) => value && plain(value).includes(text));
  });
}

export const CRM_PAGE_SIZE = 20;

export function paginate<T>(items: readonly T[], page: number, size = CRM_PAGE_SIZE): { items: T[]; page: number; pages: number; first: number; last: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  const slice = items.slice(start, start + size);
  return { items: slice, page: current, pages, first: slice.length ? start + 1 : 0, last: start + slice.length };
}

export const splitInterests = (value: string | undefined): string[] => (value ?? '').split(/[,;\n]+/).map((part) => part.trim()).filter(Boolean);

export function summarizeCrm(leads: readonly CrmLead[], now: Date): { total: number; ganhos: number; naoGanhos: number; ultimos7Dias: number } {
  const ganhos = leads.filter(isWon).length;
  const ultimos7Dias = leads.filter((l) => {
    const days = daysAgo(l.created_at, now);
    return days !== null && days >= 0 && days < 7;
  }).length;
  return { total: leads.length, ganhos, naoGanhos: leads.length - ganhos, ultimos7Dias };
}
