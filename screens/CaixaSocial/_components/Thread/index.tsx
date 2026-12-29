'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { BTN_QUIET_SM, PN_LINK, PN_NOTE } from '@/styles/painel';
import { formatWhen } from '../../format';
import { handleOf } from '../../inbox-view';
import Composer from '../Composer';
import ItemActions from '../ItemActions';
import type { ThreadProps } from './types';

/** A conversa aberta: de quem é, o post comentado, as mensagens e a resposta. */
export default function Thread({ item, reply, onWrite, onAsk, onSend, onBack, onMarked, onLeadCreated }: ThreadProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const { post } = item;

  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [item.mensagens.length]);

  return (
    <>
      <header className="flex flex-none flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-2.5">
        <button type="button" className={`${BTN_QUIET_SM} md:hidden`} onClick={onBack} aria-label="Voltar à lista">
          ←
        </button>
        <h2 className="min-w-0 flex-1 truncate font-sans! text-[1.0625rem] font-semibold">{handleOf(item.autor)}</h2>
        <ItemActions item={item} onMarked={onMarked} onLeadCreated={onLeadCreated} />
      </header>

      {post && (
        <div className="flex flex-none items-center gap-3 border-b border-line px-4 py-2.5">
          {post.imagem && (
            // eslint-disable-next-line @next/next/no-img-element -- miniatura da própria Meta, com endereço que expira
            <img src={post.imagem} alt="" className="size-11 flex-none rounded-lg object-cover" referrerPolicy="no-referrer" />
          )}
          <p className={`${PN_NOTE} line-clamp-2 min-w-0 flex-1`}>{post.legenda || 'Post sem legenda'}</p>
          {post.link && (
            <a href={post.link} target="_blank" rel="noreferrer" className={`${PN_LINK} flex-none`}>
              Ver post
            </a>
          )}
        </div>
      )}

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto" tabIndex={0} role="region" aria-label={`Mensagens de ${handleOf(item.autor)}`}>
        <ul className="flex min-h-full flex-col justify-end gap-3 p-4">
          {item.mensagens.map((m) => (
            <li key={m.id} className={cn('flex max-w-[min(85%,60ch)] flex-col gap-1', m.nossa ? 'items-end self-end' : 'items-start self-start')}>
              <p className={cn('rounded-[18px] px-4 py-2.5 leading-relaxed break-words whitespace-pre-wrap [overflow-wrap:anywhere]', m.nossa ? 'rounded-br-md bg-accent-wash' : 'rounded-bl-md bg-surface-variant')}>
                {m.texto}
              </p>
              <span className="px-1 text-[0.75rem] text-muted">
                {m.nossa ? 'Você' : handleOf(m.autor)} · {formatWhen(m.quando)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {item.podeResponder ? (
        <Composer item={item} reply={reply} onWrite={onWrite} onAsk={onAsk} onSend={onSend} />
      ) : (
        <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-line p-4">
          <p className={`${PN_NOTE} max-w-[52ch]`}>Passaram mais de 24 horas da última mensagem. A Meta só deixa responder pelo aplicativo do Instagram.</p>
          <a href="https://www.instagram.com/direct/inbox/" target="_blank" rel="noreferrer" className={BTN_QUIET_SM}>
            Abrir o Instagram
          </a>
        </div>
      )}
    </>
  );
}
