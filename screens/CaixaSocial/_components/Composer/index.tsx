import { ICON_SPARKLE } from '@/components/ui/NavIcons';
import { COMMENT_REPLY_MAX } from '@/lib/inbox-social/types';
import { BTN_PRIMARY_SM, BTN_QUIET_SM, CONFIRM, ERROR_BOX, INPUT, PN_NOTE } from '@/styles/painel';
import { formatWhen } from '../../format';
import { handleOf } from '../../inbox-view';
import type { ComposerProps } from './types';

/** O campo de resposta. A IA só sugere, e nem o Enter envia: a resposta sai apenas no clique do botão. */
export default function Composer({ item, reply, onWrite, onAsk, onSend }: ComposerProps) {
  const isComment = item.kind === 'comentario';
  const busy = reply.busy !== '';
  return (
    <div className="flex flex-none flex-col gap-2.5 border-t border-line p-3">
      {reply.erro && (
        <p className={ERROR_BOX} role="alert">
          {reply.erro}
        </p>
      )}
      {reply.aviso && <p className="text-[0.8125rem] text-warn-text">{reply.aviso}</p>}
      {reply.enviada && (
        <p className={CONFIRM} role="status">
          {isComment ? 'Resposta publicada' : 'Mensagem enviada'}
        </p>
      )}
      <textarea
        className={`${INPUT} max-h-48 min-h-[76px] resize-none [field-sizing:content]`}
        aria-label={`${isComment ? 'Resposta ao comentário' : 'Mensagem no Direct'} de ${handleOf(item.autor)}`}
        rows={2}
        maxLength={COMMENT_REPLY_MAX}
        placeholder={isComment ? 'Responda em público…' : 'Escreva a mensagem…'}
        value={reply.texto}
        readOnly={busy}
        onChange={(e) => onWrite(e.target.value)}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={BTN_QUIET_SM} onClick={onAsk} disabled={busy || !item.texto}>
          {ICON_SPARKLE}
          {reply.busy === 'sugerir' ? 'Escrevendo…' : 'Sugerir com IA'}
        </button>
        <span className={`${PN_NOTE} min-w-0 flex-1 max-sm:hidden`}>{isComment ? 'Fica visível para todos no post.' : `Dá para responder até ${formatWhen(item.respondaAte)}.`}</span>
        <button type="button" className={`${BTN_PRIMARY_SM} ml-auto`} onClick={onSend} disabled={busy || !reply.texto.trim()}>
          {reply.busy === 'enviar' ? 'Enviando…' : isComment ? 'Publicar resposta' : 'Enviar mensagem'}
        </button>
      </div>
    </div>
  );
}
