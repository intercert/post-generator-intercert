'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { apiJson } from '@/lib/api-client';
import type { InboxResponse } from '@/lib/agents/inbox';
import { needsWork } from '@/lib/calendar';
import type { NavItem } from '@/lib/nav';
import { inboxBadge, NO_BADGES, navBadge, type NavBadges } from '@/lib/nav-badges';
import { useCalendar } from '@/hooks/use-calendar';
import { useToday } from '@/hooks/use-today';

// O que a barra lateral e a barra do celular compartilham: os avisos de pendência e o nome acessível.

/** Posts do calendário que ainda pedem trabalho até hoje. */
function usePendingCount(): number {
  const today = useToday();
  const entries = useCalendar();
  return today ? entries.filter((e) => e.date <= today && needsWork(e.status)).length : 0;
}

// A caixa de Aprovações é lida uma vez para os dois menus. Só leitura: nada aqui chama IA nem decide.
let inbox = NO_BADGES.aprovacoes;
let reading = false;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

async function readInbox() {
  if (reading || document.hidden) return;
  reading = true;
  try {
    const next = inboxBadge(await apiJson<InboxResponse>('/api/agentes/aprovacoes', { cache: 'no-store' }));
    if (next.total !== inbox.total || next.ajustes !== inbox.ajustes) {
      inbox = next;
      listeners.forEach((l) => l());
    }
  } catch {
    // sem resposta: fica o último número lido; a falha do banco já aparece na faixa da casca
  } finally {
    reading = false;
  }
}

/** Relê ao trocar de tela, ao voltar para a aba e de tempos em tempos (mais curto em Aprovações, onde o número muda). */
function useInboxBadge() {
  const pathname = usePathname();
  useEffect(() => {
    void readInbox();
    const onFocus = () => void readInbox();
    const timer = window.setInterval(onFocus, pathname === '/aprovacoes' ? 10_000 : 60_000);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [pathname]);
  return useSyncExternalStore(subscribe, () => inbox, () => NO_BADGES.aprovacoes);
}

/** Os avisos do menu: pendências do Calendário e o que espera em Aprovações. */
export function useNavBadges(): NavBadges {
  return { calendario: usePendingCount(), aprovacoes: useInboxBadge() };
}

/** Nome do item para leitores de tela, com o que o aviso mostra. */
export function navItemLabel(item: NavItem, badges: NavBadges): string {
  const badge = navBadge(item.id, badges);
  return badge ? `${item.label}, ${badge.label}` : item.label;
}
