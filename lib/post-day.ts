// Regras do dia de um post criado no Criar post: todo post tem um dia e uma posição no calendário, para ficar salvo e
// poder ser publicado ou agendado. Só funções puras, sem React e sem rede.

import {
  ENTRY_LIMITS,
  SLOTS,
  entryKey,
  entryTopic,
  formatDay,
  freeSlot,
  parseISO,
  toISO,
  type CalendarEntry,
  type Slot
} from './calendar';
import type { PendingSchedule } from './calendar-warnings';

export interface DayTarget {
  date: string;
  slot: Slot;
}

/** O que já existe no banco: os itens do calendário e as chaves (entryKey) dos posts salvos. */
export interface Occupancy {
  entries: readonly CalendarEntry[];
  postKeys: readonly string[];
}

export function isOccupied({ entries, postKeys }: Occupancy, { date, slot }: DayTarget): boolean {
  return entries.some((e) => e.date === date && e.slot === slot) || postKeys.includes(entryKey(date, slot));
}

/** A posição sugerida quando o dono escolhe um dia: a primeira livre; com o dia cheio, a 1ª (que pede confirmação). */
export function slotForDate(occupancy: Occupancy, date: string): Slot {
  return freeSlot(SLOTS.filter((slot) => isOccupied(occupancy, { date, slot }))) ?? 1;
}

/** O primeiro dia, de `from` em diante, sem nada planejado nem salvo. Null se `from` não é uma data ou o ano está cheio. */
export function nextFreeDay(occupancy: Occupancy, from: string): DayTarget | null {
  const start = parseISO(from);
  if (!start) return null;
  for (let i = 0; i < 366; i++) {
    const d = new Date(start.year, start.month, start.day + i);
    const date = toISO(d.getFullYear(), d.getMonth(), d.getDate());
    if (SLOTS.every((slot) => !isOccupied(occupancy, { date, slot }))) return { date, slot: 1 };
  }
  return null;
}

/** Outro lugar para um post cuja posição foi ocupada durante a geração: a outra posição do dia ou o próximo dia livre. */
export function relocate(occupancy: Occupancy, taken: DayTarget): DayTarget | null {
  const other = freeSlot(SLOTS.filter((slot) => isOccupied(occupancy, { date: taken.date, slot })));
  return other ? { date: taken.date, slot: other } : nextFreeDay(occupancy, taken.date);
}

/** Como o item aparece para o dono: a data comemorativa ou o objetivo. */
export function entryLabel(entry: CalendarEntry): string {
  return entryTopic(entry) || entry.objetivo || 'post planejado';
}

/** O item de calendário de um post criado sem dia. Um tema longo vai inteiro em `detalhes`, que a IA recebe ao gerar de novo. */
export function entryForPost({ date, slot }: DayTarget, topic: string, objetivo: string): CalendarEntry {
  const line = topic.replace(/\s+/g, ' ').trim();
  const long = line.length > ENTRY_LIMITS.ocasiao;
  return {
    date,
    slot,
    ocasioes: line ? [long ? `${line.slice(0, ENTRY_LIMITS.ocasiao - 1).trimEnd()}…` : line] : [],
    objetivo: objetivo.replace(/\s+/g, ' ').trim().slice(0, ENTRY_LIMITS.objetivo),
    detalhes: long ? topic.trim().slice(0, ENTRY_LIMITS.detalhes) : '',
    status: 'gerado'
  };
}

const place = ({ date, slot }: DayTarget) => `${slot}º post de ${formatDay(date, true)}`;

/** Pergunta antes de usar uma posição que o dono escolheu e que já tem algo; null se está livre. */
export function replaceWarning(occupancy: Occupancy, target: DayTarget): string | null {
  if (!isOccupied(occupancy, target)) return null;
  const entry = occupancy.entries.find((e) => e.date === target.date && e.slot === target.slot);
  const what = entry ? ` ("${entryLabel(entry)}")` : '';
  const lost = occupancy.postKeys.includes(entryKey(target.date, target.slot))
    ? 'A arte e a legenda salvas serão substituídas, e o tema do calendário passa a ser o deste post.'
    : 'O tema planejado no calendário passa a ser o deste post.';
  return `O ${place(target)} já está ocupado${what}. ${lost} Continuar?`;
}

/** Por que não gerar: o servidor recusa salvar um post com publicação a caminho, e a IA seria gasta à toa. */
export function scheduleBlockMessage(target: DayTarget, { quando }: PendingSchedule): string {
  const when = quando ? ` para ${new Date(quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : '';
  return `O ${place(target)} está agendado${when}, e um post agendado não pode ser gerado de novo. Cancele o agendamento (no bloco "Publicar" deste dia) ou escolha outro dia. Nada foi gerado.`;
}
