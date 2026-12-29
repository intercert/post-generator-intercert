'use client';

import { useState, type FormEvent } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { CAPTURE_LIMITS, DEFAULT_CONSENT, type CaptureConfig } from '@/lib/capture/types';
import { BTN_PRIMARY_SM, CONFIRM, ERROR_BOX, INPUT, LABEL, PN_NOTE } from '@/styles/painel';
import type { FormSettingsProps } from './types';

export default function FormSettings({ config, onSaved }: FormSettingsProps) {
  const [whatsapp, setWhatsapp] = useState(config.whatsapp ? `+${config.whatsapp}` : '');
  const [aceite, setAceite] = useState(config.aceiteTexto ?? DEFAULT_CONSENT);
  const [politica, setPolitica] = useState(config.politicaUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      // O texto padrão não é gravado, para acompanhar o do app
      const aceiteTexto = aceite.trim() === DEFAULT_CONSENT ? '' : aceite;
      const { config: saved } = await apiJson<{ config: CaptureConfig }>('/api/links/config', jsonRequest('PUT', { whatsapp, aceiteTexto, politicaUrl: politica }));
      setWhatsapp(saved.whatsapp ? `+${saved.whatsapp}` : '');
      setAceite(saved.aceiteTexto ?? DEFAULT_CONSENT);
      setPolitica(saved.politicaUrl ?? '');
      setNotice({ ok: true, text: 'Salvo' });
      onSaved(saved);
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : 'Não foi possível salvar.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="rounded-2xl border border-line bg-surface p-5">
      <summary className="cursor-pointer font-display text-[1.125rem] font-semibold">WhatsApp e privacidade</summary>
      <p className="mt-2 mb-4 text-[0.9375rem]">O que a pessoa vê no formulário. Já funciona como está; mude só se precisar.</p>
      <form className="flex flex-col gap-4" onSubmit={(e) => void save(e)}>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Seu WhatsApp com DDD (opcional)</span>
          <input className={INPUT} type="tel" maxLength={40} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(11) 91234-5678" />
          <span className={PN_NOTE}>Com ele, um link também pode abrir direto a conversa no WhatsApp.</span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Autorização de contato</span>
          <textarea className={INPUT} rows={3} maxLength={CAPTURE_LIMITS.aceite} value={aceite} onChange={(e) => setAceite(e.target.value)} />
          <span className={PN_NOTE}>A pessoa marca que concorda com este texto antes de enviar.</span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Sua política de privacidade (opcional)</span>
          <input className={INPUT} type="url" maxLength={CAPTURE_LIMITS.politicaUrl} value={politica} onChange={(e) => setPolitica(e.target.value)} placeholder="https://" />
        </label>
        {notice && (
          <p className={notice.ok ? CONFIRM : ERROR_BOX} role={notice.ok ? 'status' : 'alert'}>
            {notice.text}
          </p>
        )}
        <button type="submit" className={`${BTN_PRIMARY_SM} self-start`} disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      </form>
    </details>
  );
}
