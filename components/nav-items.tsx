'use client';

import { needsWork } from '@/lib/calendar';
import type { NavItem } from '@/lib/nav';
import { useCalendar } from '@/lib/use-calendar';
import { useToday } from '@/lib/use-today';

// O que a barra lateral e a barra do celular compartilham: o ponto de pendência e o nome acessível.

/** Posts do calendário que ainda pedem trabalho até hoje. */
export function usePendingCount(): number {
  const today = useToday();
  const entries = useCalendar();
  return today ? entries.filter((e) => e.date <= today && needsWork(e.status)).length : 0;
}

/** Nome do item para leitores de tela; o do Calendário conta as pendências, que o ponto vermelho mostra. */
export function navItemLabel(item: NavItem, pending: number): string {
  if (item.id !== 'calendario' || pending === 0) return item.label;
  return `${item.label}, ${pending} ${pending === 1 ? 'post pendente' : 'posts pendentes'} até hoje`;
}
