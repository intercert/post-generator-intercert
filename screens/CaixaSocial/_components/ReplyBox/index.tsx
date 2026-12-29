'use client';

import { useId, useState } from 'react';
import { BTN_PRIMARY_SM, BTN_QUIET_SM, ERROR_BOX, INPUT, PN_NOTE } from '@/styles/painel';
import { sendReply, suggest } from '../../caixa-client';
import type { ReplyBoxProps } from './types';

/** O campo de resposta: a IA só sugere; nada sai sem o clique em "Enviar". */
export default function ReplyBox({ kind, id, autor, texto, contexto, onSent }: ReplyBoxProps) {
  const fieldId = useId();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState<'' | 'sugerir' | 'enviar'>('');
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  async function run(action: 'sugerir' | 'enviar', work: () => Promise<void>) {
    setBusy(action);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.');
    } finally {
      setBusy('');
    }
  }

  const askAi = () =>
    run('sugerir', async () => {
      const result = await suggest({ tipo: kind, autor, texto, contexto });
      setDraft(result.sugestao);
      setWarning(result.aviso ?? '');
    });

  const send = () =>
    run('enviar', async () => {
      await sendReply(kind, id, draft);
      setDraft('');
      setWarning('');
      onSent();
    });

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="sr-only">
        {kind === 'comentario' ? 'Resposta ao comentário' : 'Resposta no Direct'} de @{autor}
      </label>
      <textarea
        id={fieldId}
        className={INPUT}
        rows={3}
        maxLength={1000}
        placeholder="Escreva a resposta ou peça uma sugestão"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        disabled={busy !== ''}
      />
      {warning && <p className="text-[0.8125rem] text-warn-text">{warning}</p>}
      {error && (
        <p className={ERROR_BOX} role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={BTN_QUIET_SM} onClick={askAi} disabled={busy !== '' || !texto}>
          {busy === 'sugerir' ? 'Pensando…' : 'Sugerir com IA'}
        </button>
        <button type="button" className={BTN_PRIMARY_SM} onClick={send} disabled={busy !== '' || !draft.trim()}>
          {busy === 'enviar' ? 'Enviando…' : kind === 'comentario' ? 'Publicar resposta' : 'Enviar mensagem'}
        </button>
        <span className={PN_NOTE}>Revise antes: a resposta sai em nome da sua conta.</span>
      </div>
    </div>
  );
}
