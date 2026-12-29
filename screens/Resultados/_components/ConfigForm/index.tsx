'use client';

import { useState } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { AdsConfig } from '@/lib/ads/types';
import { ACTIONS, ACTION_BTN, CARD, ERROR, FIELDS, FIELD_HINT, INPUT, LABEL, btn } from '@/styles/conta';
import type { ConfigFormProps } from './types';

/** Qual conta de anúncios e qual Pixel esta empresa lê. São só IDs: o token fica em Ajustes > Instagram. */
export default function ConfigForm({ config, onSaved }: ConfigFormProps) {
  const [adAccountId, setAdAccountId] = useState(config?.adAccountId ?? '');
  const [pixelId, setPixelId] = useState(config?.pixelId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiJson<AdsConfig>('/api/anuncios/config', jsonRequest('PUT', { adAccountId, pixelId }));
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={`${FIELDS} ${CARD} max-w-[600px]`} onSubmit={save} autoComplete="off">
      <h2 className="font-display text-[1.25rem] font-semibold tracking-[-0.01em]">Conta de anúncios desta empresa</h2>
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      <div>
        <label htmlFor="ads-account" className={LABEL}>
          ID da conta de anúncios
        </label>
        <p className={FIELD_HINT}>Só números. Fica nas Configurações da empresa, em Contas, Contas de anúncios.</p>
        <input id="ads-account" className={INPUT} inputMode="numeric" value={adAccountId} onChange={(e) => setAdAccountId(e.target.value)} required />
      </div>
      <div>
        <label htmlFor="ads-pixel" className={LABEL}>
          ID do Pixel (opcional)
        </label>
        <p className={FIELD_HINT}>O número do conjunto de dados, no Gerenciador de Eventos. Serve para mostrar os eventos que o site enviou.</p>
        <input id="ads-pixel" className={INPUT} inputMode="numeric" value={pixelId} onChange={(e) => setPixelId(e.target.value)} />
      </div>
      <div className={ACTIONS}>
        <button type="submit" className={btn('primary', ACTION_BTN)} disabled={busy || !adAccountId}>
          {busy ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </form>
  );
}
