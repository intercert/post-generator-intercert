'use client';

import { useEffect, useState } from 'react';
import { BTN_QUIET_SM } from '@/styles/painel';
import { getCrmStatus, sendLeadToCrm } from '../../leads-client';
import type { CrmSendProps } from './types';

/** "Enviar ao CRM": só envia com clique; reenviar pede confirmação. */
export default function CrmSend({ lead, disabled, onSent }: CrmSendProps) {
  const [config, setConfig] = useState<{ configurado: boolean; motivo: string | null } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getCrmStatus(lead.id)
      .then((c) => alive && setConfig(c))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Não foi possível conferir o envio ao CRM.'));
    return () => {
      alive = false;
    };
  }, [lead.id]);

  async function send(reenviar: boolean) {
    setSending(true);
    setError(null);
    try {
      onSent(await sendLeadToCrm(lead.id, reenviar));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar ao CRM.');
    }
    setConfirming(false);
    setSending(false);
  }

  const blocked = disabled || sending || !config?.configurado;
  const sentAt = lead.crmEnviadoEm ? new Date(lead.crmEnviadoEm).toLocaleString('pt-BR') : null;

  return (
    <fieldset className="ld-field ld-link">
      <legend>CRM</legend>
      {sentAt && <p className="ld-hint" role="status">Enviado ao CRM em {sentAt}.</p>}
      {config && !config.configurado && <p className="ld-hint">{config.motivo}</p>}
      {config?.configurado && <p className="ld-hint">Vai a ficha como está salva.</p>}
      <span className="ld-actions">
        {!sentAt && (
          <button type="button" className={BTN_QUIET_SM} disabled={blocked} onClick={() => void send(false)}>
            {sending ? 'Enviando…' : 'Enviar ao CRM'}
          </button>
        )}
        {sentAt && !confirming && (
          <button type="button" className={BTN_QUIET_SM} disabled={blocked} onClick={() => setConfirming(true)}>
            Enviar de novo
          </button>
        )}
        {sentAt && confirming && (
          <>
            <button type="button" className={BTN_QUIET_SM} disabled={blocked} onClick={() => void send(true)}>
              {sending ? 'Enviando…' : 'Sim, enviar outra vez'}
            </button>
            <button type="button" className={BTN_QUIET_SM} disabled={sending} onClick={() => setConfirming(false)}>
              Não enviar
            </button>
          </>
        )}
      </span>
      {error && (
        <p className="ld-field-error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
