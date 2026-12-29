'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { FunnelListItem, FunnelView } from '@/lib/agents/funnel-types';
import { MAX_POSTS_PER_DAY } from '@/lib/calendar';
import {
  CAPTURE_LIMITS,
  DESTINATION_LABEL,
  LINK_DESTINATIONS,
  LINK_ORIGINS,
  LINK_ORIGIN_LABEL,
  type LinkDestination,
  type LinkOrigin
} from '@/lib/capture/types';
import { BTN_PRIMARY_SM, ERROR_BOX, INPUT, LABEL, PN_NOTE } from '@/styles/painel';
import type { NewLinkFormProps } from './types';

const FIELD = 'flex flex-col gap-1.5';
const inBio = (origem: LinkOrigin) => origem === 'post' || origem === 'avulso';

export default function NewLinkForm({ temWhatsapp, onCreated }: NewLinkFormProps) {
  const [titulo, setTitulo] = useState('');
  const [origem, setOrigem] = useState<LinkOrigin>('post');
  const [destino, setDestino] = useState<LinkDestination>('formulario');
  const [date, setDate] = useState('');
  const [slot, setSlot] = useState(1);
  const [naBio, setNaBio] = useState(true);
  const [funis, setFunis] = useState<FunnelListItem[]>([]);
  const [funnelId, setFunnelId] = useState('');
  const [pecas, setPecas] = useState<FunnelView['pecas']>([]);
  const [pieceId, setPieceId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (origem !== 'funil') return;
    let alive = true;
    apiJson<{ funis: FunnelListItem[] }>('/api/agentes/funil', { cache: 'no-store' })
      .then((r) => alive && setFunis(r.funis))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Não foi possível ler os funis.'));
    return () => {
      alive = false;
    };
  }, [origem]);

  useEffect(() => {
    if (!funnelId) return;
    let alive = true;
    apiJson<{ funil: FunnelView }>(`/api/agentes/funil/${encodeURIComponent(funnelId)}`, { cache: 'no-store' })
      .then((r) => alive && setPecas(r.funil.pecas))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Não foi possível ler as peças do funil.'));
    return () => {
      alive = false;
    };
  }, [funnelId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await apiJson('/api/links', jsonRequest('POST', { titulo, origem, destino: temWhatsapp ? destino : 'formulario', date, slot, funnelId, pieceId, naBio }));
      setTitulo('');
      await onCreated();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível criar o link.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="flex flex-col gap-4 p-5 border border-line rounded-2xl bg-surface" onSubmit={(e) => void submit(e)}>
      <h2 className="font-display text-[1.25rem] font-semibold">Novo link</h2>
      <label className={FIELD}>
        <span className={LABEL}>Título (aparece para quem abrir)</span>
        <input className={INPUT} type="text" maxLength={CAPTURE_LIMITS.titulo} value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
      </label>
      <div className="flex flex-wrap gap-4">
        <label className={`${FIELD} flex-1 min-w-48`}>
          <span className={LABEL}>De onde é</span>
          <select
            className={INPUT}
            value={origem}
            onChange={(e) => {
              const next = e.target.value as LinkOrigin;
              setOrigem(next);
              setNaBio(inBio(next));
            }}
          >
            {LINK_ORIGINS.map((o) => (
              <option key={o} value={o}>
                {LINK_ORIGIN_LABEL[o]}
              </option>
            ))}
          </select>
        </label>
        <label className={`${FIELD} flex-1 min-w-48`}>
          <span className={LABEL}>Leva para</span>
          <select className={INPUT} value={temWhatsapp ? destino : 'formulario'} onChange={(e) => setDestino(e.target.value as LinkDestination)} disabled={!temWhatsapp}>
            {LINK_DESTINATIONS.map((d) => (
              <option key={d} value={d}>
                {DESTINATION_LABEL[d]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!temWhatsapp && <p className={PN_NOTE}>Para levar direto ao WhatsApp, salve o número acima.</p>}
      {temWhatsapp && destino === 'whatsapp' && (
        <p className={PN_NOTE}>Direto para o WhatsApp só conta o clique. Para o contato entrar na conta, cadastre o lead com o código que vem na mensagem.</p>
      )}

      {(origem === 'post' || origem === 'story') && (
        <div className="flex flex-wrap gap-4">
          <label className={FIELD}>
            <span className={LABEL}>Dia {origem === 'post' ? 'do post' : 'do story (opcional)'}</span>
            <input className={INPUT} type="date" value={date} onChange={(e) => setDate(e.target.value)} required={origem === 'post'} />
          </label>
          <label className={FIELD}>
            <span className={LABEL}>Posição no dia</span>
            <select className={INPUT} value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
              {Array.from({ length: MAX_POSTS_PER_DAY }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {origem === 'funil' && (
        <div className="flex flex-wrap gap-4">
          <label className={`${FIELD} flex-1 min-w-48`}>
            <span className={LABEL}>Funil</span>
            <select
              className={INPUT}
              value={funnelId}
              onChange={(e) => {
                setFunnelId(e.target.value);
                setPieceId('');
                setPecas([]);
              }}
              required
            >
              <option value="">{funis.length ? 'Escolha o funil' : 'Nenhum funil'}</option>
              {funis.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.titulo}
                </option>
              ))}
            </select>
          </label>
          <label className={`${FIELD} flex-1 min-w-48`}>
            <span className={LABEL}>Peça</span>
            <select className={INPUT} value={pieceId} onChange={(e) => setPieceId(e.target.value)} required>
              <option value="">Escolha a peça</option>
              {pecas.map((p) => (
                <option key={p.id} value={p.id}>
                  Dia {p.dia}: {p.titulo}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <label className="flex items-center gap-2.5">
        <input className="size-4" type="checkbox" checked={naBio} onChange={(e) => setNaBio(e.target.checked)} />
        Mostrar na página da bio
      </label>
      {error && (
        <p className={ERROR_BOX} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={`${BTN_PRIMARY_SM} self-start`} disabled={saving}>
        {saving ? 'Criando…' : 'Criar link'}
      </button>
    </form>
  );
}
