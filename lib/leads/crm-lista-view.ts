// Como os leads lidos do CRM aparecem nas telas. Funções puras.
import type { CrmLead } from './crm-lista';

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
  if (!/^\d{10,11}$/.test(digits)) return phone;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, -4)}-${digits.slice(-4)}`;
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

export function summarizeCrm(leads: readonly CrmLead[], now: Date): { total: number; ganhos: number; naoGanhos: number; ultimos7Dias: number } {
  const ganhos = leads.filter(isWon).length;
  const ultimos7Dias = leads.filter((l) => {
    const days = daysAgo(l.created_at, now);
    return days !== null && days >= 0 && days < 7;
  }).length;
  return { total: leads.length, ganhos, naoGanhos: leads.length - ganhos, ultimos7Dias };
}
