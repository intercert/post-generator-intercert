'use client';

import { useId, useState } from 'react';
import { dayKeySaoPaulo } from '@/lib/ai/budget';
import { SUGGESTION_MAX, followUpReason, followUpWhatsappUrl, phoneOf } from '@/lib/leads/follow-up';
import { BTN_PRIMARY_SM, BTN_QUIET_SM } from '@/styles/painel';
import { markFollowUp, suggestMessage } from '../../leads-client';
import type { FollowUpProps } from './types';

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** O retorno ao lead: a IA sugere o texto, o dono ajusta, copia ou abre o WhatsApp e marca como feito. O sistema não envia nada. */
export default function FollowUp({ lead, disabled, onDone }: FollowUpProps) {
  const uid = useId();
  const [text, setText] = useState('');
  const [warning, setWarning] = useState<string | null>(null);
  const [busy, setBusy] = useState<'sugerir' | 'feito' | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reason = followUpReason(lead, dayKeySaoPaulo(new Date()));

  async function suggest() {
    setBusy('sugerir');
    setError(null);
    setStatus(null);
    try {
      const r = await suggestMessage(lead.id);
      setText(r.mensagem);
      setWarning(r.aviso);
    } catch (e) {
      setError(messageOf(e, 'Não foi possível sugerir a mensagem.'));
    }
    setBusy(null);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus('Mensagem copiada.');
    } catch {
      setStatus('Não deu para copiar sozinho. Selecione o texto e copie.');
    }
  }

  async function done() {
    setBusy('feito');
    setError(null);
    try {
      onDone(await markFollowUp(lead.id));
      setStatus('Retorno marcado como feito.');
    } catch (e) {
      setError(messageOf(e, 'Não foi possível marcar o retorno.'));
    }
    setBusy(null);
  }

  const blocked = disabled || busy !== null;

  return (
    <fieldset className="ld-field ld-link">
      <legend>Retorno</legend>
      <p className="ld-hint">
        {reason?.tipo === 'vencida' && 'A próxima ação está atrasada. '}
        {reason?.tipo === 'hoje' && 'A próxima ação é para hoje. '}
        {reason?.tipo === 'parado' && `Sem movimento há ${reason.dias} dias. `}
        {lead.retornoEm && `Último retorno em ${new Date(lead.retornoEm).toLocaleDateString('pt-BR')}. `}
        A sugestão usa o que já está salvo na ficha. Nada é enviado pelo sistema.
      </p>
      <span className="ld-actions">
        <button type="button" className={BTN_PRIMARY_SM} disabled={blocked} onClick={() => void suggest()}>
          {busy === 'sugerir' ? 'Escrevendo…' : text ? 'Sugerir outra' : 'Sugerir mensagem'}
        </button>
        <button type="button" className={BTN_QUIET_SM} disabled={blocked} onClick={() => void done()}>
          {busy === 'feito' ? 'Marcando…' : 'Marcar retorno como feito'}
        </button>
      </span>
      {text && (
        <>
          <label htmlFor={`${uid}-msg`}>Mensagem (pode ajustar)</label>
          <textarea id={`${uid}-msg`} rows={5} maxLength={SUGGESTION_MAX} value={text} onChange={(e) => setText(e.target.value)} />
          {warning && (
            <p className="ld-field-error" role="alert">
              {warning}
            </p>
          )}
          <span className="ld-actions">
            <button type="button" className={BTN_QUIET_SM} onClick={() => void copy()}>
              Copiar
            </button>
            <a className={BTN_QUIET_SM} href={followUpWhatsappUrl(lead.contato, text)} target="_blank" rel="noopener noreferrer">
              Abrir no WhatsApp
            </a>
          </span>
          {!phoneOf(lead.contato) && <p className="ld-hint">O contato não é um telefone: no WhatsApp, escolha a pessoa.</p>}
        </>
      )}
      {status && (
        <p className="ld-hint" role="status">
          {status}
        </p>
      )}
      {error && (
        <p className="ld-field-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
