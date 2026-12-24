'use client';

import { useId, useState } from 'react';
import { pieceNumbers, postLabel, situationView } from '@/lib/agents/funnel-results-view';
import { btn } from '@/styles/agencia';
import { useMeasure } from '@/screens/Funil/_components/FunnelMeasure';
import { CHIP, CHIP_TONE, FIELD_ERROR, HINT } from '@/screens/Funil/ui';
import type { PostLinkProps } from './types';

/** Em uma peça do Instagram: ligar ao post do calendário que nasceu dela (ou desligar) e ver em que ponto ele está. */
export default function PostLink({ piece, estado }: PostLinkProps) {
  const measure = useMeasure();
  const selectId = useId();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!measure) return null;

  const linked = piece.postDate !== null && piece.postSlot !== null;
  const readOnly = estado === 'arquivado';
  const result = measure.pieceResult(piece.id);
  const situation = situationView(linked ? (result?.situacao ?? 'ligada-sem-publicacao') : 'sem-ligacao');
  const numbers = pieceNumbers(result);
  const ownKey = linked ? `${piece.postDate}:${piece.postSlot}` : null;

  function openPicker() {
    setError(null);
    setChoice('');
    setOpen(true);
    if (!measure?.posts) measure?.loadPosts();
  }

  async function submit(post: { date: string; slot: number } | null) {
    if (!measure || busy) return;
    setBusy(true);
    setError(null);
    const message = await measure.link(piece.id, post);
    setBusy(false);
    if (message) setError(message);
    else setOpen(false);
  }

  function choose() {
    const [date, slot] = choice.split(':');
    if (date && slot) void submit({ date, slot: Number(slot) });
  }

  return (
    <div className="fm-link" data-linked={linked}>
      <div className="fm-link-row">
        <span className="fm-link-label">Post do calendário</span>
        <span className={`${CHIP} ${CHIP_TONE[situation.tone]}`}>
          {situation.label}
        </span>
      </div>
      <p className="fm-link-post">{linked ? postLabel(piece.postDate, piece.postSlot) : 'Nenhum post ligado a esta peça.'}</p>
      {linked && result?.situacao === 'publicada-com-numeros' && numbers && <p className={HINT}>{numbers}</p>}
      {linked && result?.situacao === 'ligada-sem-publicacao' && <p className={HINT}>Os números só aparecem depois que o post for publicado no Instagram pelo painel.</p>}

      {!readOnly && !open && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn('quiet', 'sm')} onClick={openPicker}>
            {linked ? 'Trocar o post' : 'Ligar ao post publicado'}
          </button>
          {linked && (
            <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => void submit(null)}>
              {busy ? 'Desligando…' : 'Desligar'}
            </button>
          )}
        </div>
      )}

      {!readOnly && open && (
        <div className="fm-picker">
          <label htmlFor={selectId}>Escolha o post desta peça</label>
          {measure.postsError ? (
            <p className={FIELD_ERROR} role="alert">
              {measure.postsError}
            </p>
          ) : !measure.posts ? (
            <p className={HINT} role="status">
              Lendo os posts do calendário…
            </p>
          ) : measure.posts.length === 0 ? (
            <p className={HINT}>Nenhum post salvo no calendário ainda. Crie o post em Criar post e volte aqui.</p>
          ) : (
            <select id={selectId} value={choice} disabled={busy} onChange={(e) => setChoice(e.target.value)}>
              <option value="">Escolha um post…</option>
              {measure.posts.map((o) => {
                const usedBy = measure.used.get(o.value);
                const mine = o.value === ownKey;
                return (
                  <option key={o.value} value={o.value} disabled={Boolean(usedBy) && !mine}>
                    {o.label}
                    {mine ? ' (o atual)' : usedBy ? ` (já ligado à peça "${usedBy}")` : ''}
                  </option>
                );
              })}
            </select>
          )}
          {error && (
            <p className={FIELD_ERROR} role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn('primary', 'sm')} disabled={busy || !choice || choice === ownKey} onClick={choose}>
              {busy ? 'Ligando…' : 'Ligar'}
            </button>
            <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {!open && error && (
        <p className={FIELD_ERROR} role="alert">
          {error}
        </p>
      )}
      {readOnly && !linked && <p className={HINT}>Funil arquivado: os vínculos não mudam mais.</p>}
    </div>
  );
}
