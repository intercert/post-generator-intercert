'use client';

import { useState } from 'react';
import { sendReply, suggest } from './caixa-client';
import type { InboxItem } from './inbox-view';

export interface Reply {
  texto: string;
  /** Aviso da IA sobre a sugestão, para o dono conferir. */
  aviso: string;
  erro: string;
  busy: '' | 'sugerir' | 'enviar';
  enviada: boolean;
}

const EMPTY: Reply = { texto: '', aviso: '', erro: '', busy: '', enviada: false };

/** Um rascunho por item, guardado fora da conversa aberta: trocar de conversa não perde o texto nem deixa enviar duas vezes. */
export function useReplies() {
  const [replies, setReplies] = useState<Record<string, Reply>>({});
  const patch = (id: string, change: Partial<Reply>) => setReplies((all) => ({ ...all, [id]: { ...(all[id] ?? EMPTY), ...change } }));

  async function run(id: string, busy: 'sugerir' | 'enviar', work: () => Promise<Partial<Reply>>) {
    patch(id, { busy, erro: '', enviada: false });
    try {
      patch(id, { ...(await work()), busy: '' });
    } catch (e) {
      patch(id, { busy: '', erro: e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.' });
    }
  }

  return {
    replyOf: (id: string): Reply => replies[id] ?? EMPTY,
    write: (id: string, texto: string) => patch(id, { texto, enviada: false }),
    ask: (item: InboxItem) =>
      run(item.id, 'sugerir', async () => {
        const { sugestao, aviso } = await suggest({ tipo: item.kind, autor: item.autor || 'sem nome', texto: item.texto, contexto: item.contexto });
        return { texto: sugestao, aviso: aviso ?? '' };
      }),
    send: (item: InboxItem, texto: string, onSent: () => void) =>
      run(item.id, 'enviar', async () => {
        await sendReply(item.kind, item.id, texto);
        onSent();
        return { texto: '', aviso: '', enviada: true };
      })
  };
}
