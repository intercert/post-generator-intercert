// Os avisos do menu (lateral e celular): o ponto do Calendário e o contador de Aprovações. Puro, sem React nem rede.
import type { InboxResponse } from '@/lib/agents/inbox';

export interface NavBadges {
  /** Posts do calendário pendentes até hoje. */
  calendario: number;
  /** O que espera o dono em Aprovações e, disso, em quantos o cliente pediu ajustes. */
  aprovacoes: { total: number; ajustes: number };
}

export const NO_BADGES: NavBadges = { calendario: 0, aprovacoes: { total: 0, ajustes: 0 } };

export function inboxBadge(response: Pick<InboxResponse, 'itens' | 'total'>): NavBadges['aprovacoes'] {
  return { total: response.total, ajustes: response.itens.filter((i) => i.cliente?.estado === 'ajustes').length };
}

export interface NavBadge {
  /** O número que aparece; sem ele, é só o ponto. */
  text: string | null;
  /** Destaque: há pedido de ajustes do cliente. */
  urgent: boolean;
  /** O mesmo aviso por extenso, para o leitor de tela. */
  label: string;
}

/** O aviso de uma tela, ou null quando não há nada esperando. */
export function navBadge(id: string, badges: NavBadges): NavBadge | null {
  if (id === 'calendario') {
    const n = badges.calendario;
    return n > 0 ? { text: null, urgent: true, label: `${n} ${n === 1 ? 'post pendente' : 'posts pendentes'} até hoje` } : null;
  }
  // Aprovações mora na seção Início: o mesmo aviso aparece no item do menu
  if (id !== 'aprovacoes' && id !== 'inicio') return null;
  const { total, ajustes } = badges.aprovacoes;
  if (total === 0) return null;
  const waiting = `${total} ${total === 1 ? 'item esperando' : 'itens esperando'}`;
  return {
    text: total > 99 ? '99+' : String(total),
    urgent: ajustes > 0,
    label: ajustes > 0 ? `${waiting}, o cliente pediu ajustes em ${ajustes}` : waiting
  };
}
