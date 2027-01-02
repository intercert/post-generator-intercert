'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { apiJson, jsonRequest } from '@/lib/api-client';
import type { FunnelListItem, FunnelView } from '@/lib/agents/funnel-types';
import { MAX_POSTS_PER_DAY } from '@/lib/calendar';
import {
  CAPTURE_LIMITS,
  LINK_DESTINATIONS,
  LINK_ORIGINS,
  LINK_ORIGIN_LABEL,
  type LinkDestination,
  type LinkOrigin,
  type LinkView
} from '@/lib/capture/types';
import { BTN_PRIMARY, BTN_QUIET, ERROR_BOX, INPUT, LABEL, PN_NOTE } from '@/styles/painel';
import type { NewLinkFormProps } from './types';

const FIELD = 'flex flex-col gap-1.5';
const CHOICE =
  'relative flex cursor-pointer rounded-2xl border-[1.5px] border-line-strong text-ink hover:border-muted has-checked:border-accent-text has-checked:bg-surface-variant has-disabled:cursor-not-allowed has-disabled:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text';
const RADIO = 'absolute inset-0 size-full cursor-pointer opacity-0';

const PLACE_HELP: Record<LinkOrigin, string> = {
  post: 'Endereço em legenda de post não é clicável. Por isso este link aparece na página do seu perfil, e a legenda pode dizer “link na bio”.',
  story: 'Cole o endereço na figurinha de link do story.',
  funil: 'Para uma peça de um funil que você já montou.',
  anuncio: 'Use o endereço como destino do anúncio.',
  avulso: 'Para mensagem, e-mail, assinatura, cartão ou onde quiser.'
};
const DESTINATION_HELP: Record<LinkDestination, { title: string; text: string }> = {
  formulario: { title: 'Preenche um formulário', text: 'O contato entra em Leads sozinho.' },
  whatsapp: { title: 'Abre o seu WhatsApp', text: 'Conta só os cliques. O lead, você cadastra.' },
  site: { title: 'Vai para o seu site', text: 'Para vender. A venda aparece aqui quando o site avisar.' }
};
const inBio = (origem: LinkOrigin) => origem === 'post' || origem === 'avulso';

export default function NewLinkForm({ temWhatsapp, onCreated, onCancel }: NewLinkFormProps) {
  const [titulo, setTitulo] = useState('');
  const [origem, setOrigem] = useState<LinkOrigin>('post');
  const [destino, setDestino] = useState<LinkDestination>('formulario');
  const [url, setUrl] = useState('');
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
      const { link } = await apiJson<{ link: LinkView }>('/api/links', jsonRequest('POST', { titulo, origem, destino: destino === 'whatsapp' && !temWhatsapp ? 'formulario' : destino, url, date, slot, funnelId, pieceId, naBio }));
      setTitulo('');
      await onCreated(link);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível criar o link.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="flex flex-col gap-5 p-5 border border-line rounded-2xl bg-surface" onSubmit={(e) => void submit(e)}>
      <h2 className="font-display text-[1.25rem] font-semibold">Novo link</h2>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className={`${LABEL} mb-1.5`}>Onde você vai divulgar?</legend>
        <div className="flex flex-wrap gap-2">
          {LINK_ORIGINS.map((o) => (
            <label key={o} className={`${CHOICE} min-h-11 items-center px-4`}>
              <input
                className={RADIO}
                type="radio"
                name="origem"
                value={o}
                checked={origem === o}
                onChange={() => {
                  setOrigem(o);
                  setNaBio(inBio(o));
                }}
              />
              {LINK_ORIGIN_LABEL[o]}
            </label>
          ))}
        </div>
        <p className={PN_NOTE}>{PLACE_HELP[origem]}</p>
      </fieldset>

      {(origem === 'post' || origem === 'story') && (
        <div className="flex flex-wrap gap-4">
          <label className={FIELD}>
            <span className={LABEL}>{origem === 'post' ? 'Dia do post' : 'Dia do story (opcional)'}</span>
            <input className={INPUT} type="date" value={date} onChange={(e) => setDate(e.target.value)} required={origem === 'post'} />
          </label>
          <label className={FIELD}>
            <span className={LABEL}>Se houver mais de um no dia, qual?</span>
            <select className={INPUT} value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
              {Array.from({ length: MAX_POSTS_PER_DAY }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {i + 1}º do dia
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

      <label className={FIELD}>
        <span className={LABEL}>Título que a pessoa vai ver</span>
        <input
          className={INPUT}
          type="text"
          maxLength={CAPTURE_LIMITS.titulo}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
          placeholder="Ex.: Quero um orçamento"
          required
        />
      </label>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className={`${LABEL} mb-1.5`}>O que acontece quando ela abre?</legend>
        <div className="grid gap-2 min-[700px]:grid-cols-3">
          {LINK_DESTINATIONS.map((d) => (
            <label key={d} className={`${CHOICE} flex-col px-4 py-3`}>
              <input
                className={RADIO}
                type="radio"
                name="destino"
                value={d}
                checked={(destino === 'whatsapp' && !temWhatsapp ? 'formulario' : destino) === d}
                disabled={d === 'whatsapp' && !temWhatsapp}
                onChange={() => setDestino(d)}
              />
              <span className="font-semibold">{DESTINATION_HELP[d].title}</span>
              <span className="text-[0.8125rem] text-muted">
                {d === 'whatsapp' && !temWhatsapp ? 'Antes, salve o seu número em “WhatsApp e privacidade”.' : DESTINATION_HELP[d].text}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {destino === 'site' && (
        <label className={FIELD}>
          <span className={LABEL}>Endereço da página de compra</span>
          <input className={INPUT} type="url" maxLength={CAPTURE_LIMITS.politicaUrl} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://seusite.com.br/comprar" required />
        </label>
      )}

      <label className="flex items-center gap-2.5">
        <input className="size-4" type="checkbox" checked={naBio} onChange={(e) => setNaBio(e.target.checked)} />
        Mostrar também na página do meu perfil
      </label>
      {error && (
        <p className={ERROR_BOX} role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={BTN_PRIMARY} disabled={saving}>
          {saving ? 'Criando…' : 'Criar link'}
        </button>
        {onCancel && (
          <button type="button" className={BTN_QUIET} onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
