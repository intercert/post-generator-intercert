'use client';

import { conversationMarkKey } from '@/lib/inbox-social/mark';
import { PN_CARD, PN_NOTE } from '@/styles/painel';
import { formatWhen } from '../../format';
import ItemActions from '../ItemActions';
import ReplyBox from '../ReplyBox';
import type { ConversationCardProps } from './types';

/** Uma conversa do Direct. Fora da janela de 24 h não há campo de resposta: a Meta não aceitaria. */
export default function ConversationCard({ conversation, onChanged }: ConversationCardProps) {
  const { pessoa, mensagens, janelaAberta, respondaAte } = conversation;
  const lastIncoming = [...mensagens].reverse().find((m) => !m.nossa)?.texto ?? '';
  return (
    <article className={`${PN_CARD} gap-3!`}>
      <p className="font-semibold">@{pessoa}</p>
      <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto" tabIndex={0} aria-label={`Mensagens com @${pessoa}`}>
        {mensagens.map((m) => (
          <li key={m.id} className={`max-w-[85%] rounded-2xl px-3 py-2 ${m.nossa ? 'self-end bg-surface-high' : 'self-start border border-line'}`}>
            <p className="whitespace-pre-wrap break-words">{m.texto}</p>
            <p className={PN_NOTE}>
              {m.nossa ? 'Você' : `@${pessoa}`} · {formatWhen(m.quando)}
            </p>
          </li>
        ))}
      </ul>
      {janelaAberta ? (
        <>
          <p className={PN_NOTE}>Dá para responder por aqui até {formatWhen(respondaAte)}.</p>
          <ReplyBox
            kind="direct"
            id={conversation.id}
            autor={pessoa}
            texto={lastIncoming}
            contexto={mensagens.slice(-10).map((m) => `${m.nossa ? 'Empresa' : 'Pessoa'}: ${m.texto}`)}
            onSent={onChanged}
          />
        </>
      ) : (
        <p className="text-[0.8125rem] text-warn-text">Passaram mais de 24 horas da última mensagem da pessoa: responda pelo aplicativo do Instagram.</p>
      )}
      <ItemActions
        kind="direct"
        autor={pessoa === 'sem nome' ? '' : pessoa}
        texto={lastIncoming}
        jaELead={conversation.jaELead}
        situacao={conversation.situacao}
        chave={conversationMarkKey(conversation)}
        onChanged={onChanged}
      />
    </article>
  );
}
