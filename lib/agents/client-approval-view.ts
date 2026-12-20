// Como a aprovação do cliente aparece na caixa de Aprovações: o selo do cartão e o texto da gaveta. Puro (sem React, banco
// nem rede). A resposta do cliente é só informação: nada daqui aprova nem recusa a tarefa (AD-8).
import type { ClientLinkStatus } from '@/lib/agents/client-approval';
import { clip } from '@/lib/agents/inbox-view';
import type { InboxItem } from '@/lib/agents/inbox';

/** Só a arte e o post (de uma tarefa) vão ao cliente; pauta, revisão, plano e publicação não. */
export const canSendToClient = (item: Pick<InboxItem, 'origem' | 'tipo'>): boolean => item.origem === 'tarefa' && (item.tipo === 'arte' || item.tipo === 'post');

/** O id da tarefa de um item da caixa (`tarefa:abc` → `abc`); null para as sugestões. */
export const taskIdOf = (item: Pick<InboxItem, 'id' | 'origem'>): string | null => (item.origem === 'tarefa' ? item.id.slice('tarefa:'.length) : null);

export type ClientBadgeTone = 'ok' | 'ajustes' | 'espera' | 'neutro';

export interface ClientBadge {
  tom: ClientBadgeTone;
  /** O texto do selo: "Cliente aprovou", "Cliente pediu ajustes: troque a foto…", "Aguardando o cliente". */
  texto: string;
}

const day = (iso: string): string => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};

/** O selo do cartão; null quando não há nada a mostrar (nunca houve link, ou o link foi cancelado). */
export function clientBadge(status: ClientLinkStatus | null | undefined, commentMax = 80): ClientBadge | null {
  if (!status) return null;
  switch (status.estado) {
    case 'aprovado':
      return { tom: 'ok', texto: 'Cliente aprovou' };
    case 'ajustes':
      return { tom: 'ajustes', texto: status.comentario ? `Cliente pediu ajustes: ${clip(status.comentario, commentMax)}` : 'Cliente pediu ajustes' };
    case 'aguardando':
      return { tom: 'espera', texto: 'Aguardando o cliente' };
    case 'expirado':
      return { tom: 'neutro', texto: 'Link do cliente vencido' };
    default:
      return null;
  }
}

/** Os itens que o cliente já respondeu, com quem pediu ajustes primeiro. Só para avisar o dono. */
export function clientReplies<T extends Pick<InboxItem, 'cliente'>>(items: readonly T[]): T[] {
  const rank = (i: T) => (i.cliente?.estado === 'ajustes' ? 0 : i.cliente?.estado === 'aprovado' ? 1 : null);
  return items.filter((i) => rank(i) !== null).sort((a, b) => rank(a)! - rank(b)!);
}

/** "Vale até 24/12." para o link ativo. */
export const validityLabel = (expiraEm: string): string => `Vale até ${day(expiraEm)}.`;

/** Quem respondeu e quando, para a gaveta: "Maria, em 18/12" ou "Cliente, em 18/12". */
export function answeredBy(status: Pick<ClientLinkStatus, 'nomeCliente' | 'respondidoEm'>): string {
  const when = status.respondidoEm ? `em ${day(status.respondidoEm)}` : '';
  return [status.nomeCliente ?? 'O cliente', when].filter(Boolean).join(', ');
}

/** Garante o "#" na frente de cada hashtag e tira as repetidas, sem mudar a ordem. Para a página do cliente. */
export function splitHashtags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const t = raw.trim().replace(/^#+/, '');
    if (!t || /\s/.test(t)) continue;
    const tag = `#${t}`;
    if (!seen.has(tag.toLowerCase())) {
      seen.add(tag.toLowerCase());
      out.push(tag);
    }
  }
  return out;
}
