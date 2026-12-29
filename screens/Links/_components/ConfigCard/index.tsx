'use client';

import { useState, type FormEvent } from 'react';
import CopyButton from '@/components/ui/CopyButton';
import { apiJson, jsonRequest } from '@/lib/api-client';
import { CAPTURE_LIMITS, DEFAULT_CONSENT, type CaptureConfig } from '@/lib/capture/types';
import { BTN_PRIMARY_SM, CONFIRM, ERROR_BOX, INPUT, LABEL, PN_NOTE } from '@/styles/painel';
import type { ConfigCardProps } from './types';

const CARD = 'flex flex-col gap-4 p-5 border border-line rounded-2xl bg-surface';

export default function ConfigCard({ config, baseUrl, onSaved }: ConfigCardProps) {
  const [whatsapp, setWhatsapp] = useState(config.whatsapp ? `+${config.whatsapp}` : '');
  const [aceite, setAceite] = useState(config.aceiteTexto ?? DEFAULT_CONSENT);
  const [politica, setPolitica] = useState(config.politicaUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const bio = `${baseUrl ?? ''}/b/${config.bioCodigo}`;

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
    <section className={CARD} aria-labelledby="captura-config">
      <h2 id="captura-config" className="font-display text-[1.25rem] font-semibold">
        Página da bio e captura
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <p className="min-w-0 [overflow-wrap:anywhere]">
          Endereço da bio: <strong>{bio}</strong>
        </p>
        {baseUrl && <CopyButton text={bio} label="o endereço da bio" />}
      </div>
      <p className={PN_NOTE}>
        Cole no perfil do Instagram. Link em legenda não é clicável: o número de cada post vindo da bio é o do assunto que a pessoa escolheu na página, não a certeza de que ela viu aquele post.
      </p>

      <form className="flex flex-col gap-4" onSubmit={(e) => void save(e)}>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Número de WhatsApp (opcional, com DDD)</span>
          <input className={INPUT} type="tel" maxLength={40} value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="(11) 91234-5678" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Texto do aceite de contato</span>
          <textarea className={INPUT} rows={3} maxLength={CAPTURE_LIMITS.aceite} value={aceite} onChange={(e) => setAceite(e.target.value)} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Endereço da política de privacidade (opcional)</span>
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
    </section>
  );
}
