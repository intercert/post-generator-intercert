'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { FUNNEL_LIMITS, PIECE_KIND_LABEL } from '@/lib/agents/funnel-types';
import { NO_DATA, dayLabel, draftOf, pieceActions, pieceInStageRange, textOrNoData, validatePieceEdit, type PieceDraft, type PieceErrors, type PieceField } from '@/lib/agents/funnel-view';
import { isInstagramPiece } from '@/lib/agents/funnel-types';
import { EYEBROW, btn } from '@/styles/agencia';
import FunnelSlides from '@/screens/Funil/_components/FunnelSlides';
import { ICON_CHECK, ICON_COPY, PIECE_ICONS } from '@/screens/Funil/_components/Icons';
import PieceWork from '@/screens/Funil/_components/PieceWork';
import PieceSituationChip from '@/screens/Funil/_components/PieceSituationChip';
import { CHIP, CHIP_TONE, DD, DOT, DT, FIELD, FIELD_ERROR, HINT, INPUT, LABEL } from '@/screens/Funil/ui';
import type { CopyButtonProps, PieceCardProps } from './types';
import PostLink from '@/screens/Funil/_components/PostLink';

/** Copia o texto para a área de transferência; sem a API (página sem HTTPS), cai no método antigo. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function CopyButton({ text }: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'copiado' | 'falhou'>('idle');
  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <>
      <button
        type="button"
        className={btn('quiet', 'sm', 'gap-1.5')}
        onClick={() => {
          void copyText(text).then((ok) => setState(ok ? 'copiado' : 'falhou'));
        }}
      >
        {state === 'copiado' ? ICON_CHECK : ICON_COPY}
        {state === 'copiado' ? 'Copiado' : 'Copiar texto'}
      </button>
      <span className="sr-only" role="status">
        {state === 'copiado' ? 'Texto copiado.' : state === 'falhou' ? 'Não deu para copiar. Selecione o texto e copie com o teclado.' : ''}
      </span>
      {state === 'falhou' && <span className={FIELD_ERROR}>Não deu para copiar. Selecione o texto e copie com o teclado.</span>}
    </>
  );
}

const FIELD_LABEL: Record<PieceField, string> = { titulo: 'Título', tema: 'Tema', cta: 'Chamada para ação', dia: 'Dia' };

/** Uma peça do funil: tipo, dia, tema e chamada, com edição no lugar e, nas peças de apoio, o texto escrito. */
export default function PieceCard({
  piece,
  estado,
  duracaoDias,
  stage,
  writing,
  onWrite,
  onSave
}: PieceCardProps) {
  const actions = pieceActions(estado, piece);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PieceDraft>(() => draftOf(piece));
  const [errors, setErrors] = useState<PieceErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  // Ao fechar a edição o foco volta ao botão que a abriu (quem navega pelo teclado não se perde)
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  const kindLabel = (PIECE_KIND_LABEL as Record<string, string>)[piece.tipo] ?? NO_DATA;
  const inRange = pieceInStageRange(piece, stage);

  function open() {
    setDraft(draftOf(piece));
    setErrors({});
    setSaveError(null);
    setEditing(true);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const result = validatePieceEdit(piece, draft, duracaoDias);
    if (!result.ok) {
      setErrors(result.errors);
      const first = (['titulo', 'tema', 'cta', 'dia'] as const).find((f) => result.errors[f]);
      if (first) document.getElementById(`fn-${piece.id}-${first}`)?.focus();
      return;
    }
    setErrors({});
    if (result.edit === null) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const message = await onSave(result.edit);
    setSaving(false);
    if (message) setSaveError(message);
    else setEditing(false);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && !saving) {
      e.stopPropagation();
      setEditing(false);
    }
  }

  const setField = (field: PieceField, value: string) => {
    setDraft((d) => ({ ...d, [field]: value }));
    if (errors[field]) setErrors((x) => ({ ...x, [field]: undefined }));
  };

  // A pílula das peças de apoio; a das peças do Instagram acompanha o pedido (PieceSituationChip)
  const chip: { tone: 'ok' | 'neutro'; text: string } = actions.temTexto ? { tone: 'ok', text: 'Texto escrito' } : { tone: 'neutro', text: 'Sem texto ainda' };

  return (
    <li
      className="flex flex-col gap-2.5 min-w-0 p-3.5 border border-line rounded-(--radius-control) bg-surface data-[sent=true]:border-ok"
      data-kind={piece.tipo}
      data-sent={actions.enviada} aria-label={`${kindLabel}: ${textOrNoData(piece.titulo)}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 min-w-0 text-muted text-[0.75rem] font-semibold">
          <span className="inline-grid flex-none place-items-center size-7 rounded-lg bg-accent-wash text-accent-text">{PIECE_ICONS[piece.tipo]}</span>
          {kindLabel}
        </span>
        <span
          className="flex-none px-2 py-0.5 border border-line-strong rounded-full font-mono text-[0.6875rem] tracking-[0.04em] uppercase data-[out=true]:border-warn data-[out=true]:text-warn-text"
          title={inRange === false ? 'Este dia está fora da faixa da etapa.' : undefined}
          data-out={inRange === false}
        >
          {dayLabel(piece.dia)}
        </span>
      </div>

      {!editing && (
        <>
          <h4 className="text-[1rem] font-semibold leading-[1.3] [overflow-wrap:anywhere]">{textOrNoData(piece.titulo)}</h4>
          <dl className="flex flex-col gap-2 text-[0.8125rem]">
            <div>
              <dt className={DT}>Tema</dt>
              <dd className={DD}>{textOrNoData(piece.tema)}</dd>
            </div>
            <div>
              <dt className={DT}>Chamada</dt>
              <dd className={DD}>{textOrNoData(piece.cta)}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {actions.apoio ? <span className={`${CHIP} ${CHIP_TONE[chip.tone]}`}>{chip.text}</span> : <PieceSituationChip pieceId={piece.id} requestId={piece.requestId} />}
            <div className="flex flex-wrap gap-1.5">
              {actions.editar && (
                <button type="button" ref={editButton} className={btn('quiet', 'sm')} onClick={open}>
                  Editar
                </button>
              )}
              {actions.escrever && (
                <button type="button" className={btn('quiet', 'sm')} disabled={writing} onClick={onWrite}>
                  {writing ? 'Escrevendo…' : actions.temTexto ? 'Escrever de novo' : 'Escrever texto'}
                </button>
              )}
            </div>
          </div>
          {actions.motivo && actions.enviada && <p className={HINT}>{actions.motivo}</p>}
          {isInstagramPiece(piece.tipo) && <PostLink piece={piece} estado={estado} />}
          {writing && (
            <p className="flex items-center text-muted text-[0.8125rem]" role="status">
              <i className={`${DOT} mr-1.5`} aria-hidden="true" />
              Escrevendo o texto da peça…
            </p>
          )}
        </>
      )}

      {!editing && !actions.apoio && <PieceWork pieceId={piece.id} requestId={piece.requestId} canSend={actions.enviar} />}
      {!editing && piece.tipo === 'carrossel' && piece.requestId && <FunnelSlides requestId={piece.requestId} />}

      {actions.apoio && actions.temTexto && piece.texto && (
        <div className="flex flex-col gap-2 pt-2.5 border-t border-dashed border-line-strong">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={EYEBROW}>Texto escrito</span>
            <CopyButton text={piece.texto} />
          </div>
          <pre className="max-h-[22rem] p-3 overflow-auto rounded-(--radius-control) bg-surface-high [font-family:inherit] text-[0.875rem] leading-[1.5] whitespace-pre-wrap [overflow-wrap:anywhere]">{piece.texto}</pre>
        </div>
      )}

      {editing && (
        <form className="flex flex-col gap-3" onSubmit={(e) => void save(e)} onKeyDown={onKeyDown} noValidate aria-label={`Editar a peça ${textOrNoData(piece.titulo)}`}>
          {(['titulo', 'tema', 'cta'] as const).map((field) => {
            const id = `fn-${piece.id}-${field}`;
            const max = field === 'titulo' ? FUNNEL_LIMITS.titulo : field === 'tema' ? FUNNEL_LIMITS.tema : FUNNEL_LIMITS.cta;
            return (
              <div key={field} className={FIELD}>
                <label className={LABEL} htmlFor={id}>{FIELD_LABEL[field]}</label>
                {field === 'tema' ? (
                  <textarea className={INPUT} id={id} rows={3} maxLength={max} value={draft[field]} disabled={saving} onChange={(e) => setField(field, e.target.value)} aria-invalid={errors[field] ? true : undefined} aria-describedby={errors[field] ? `${id}-erro` : undefined} />
                ) : (
                  <input className={INPUT} id={id} type="text" maxLength={max} value={draft[field]} disabled={saving} onChange={(e) => setField(field, e.target.value)} autoFocus={field === 'titulo'} aria-invalid={errors[field] ? true : undefined} aria-describedby={errors[field] ? `${id}-erro` : undefined} />
                )}
                {errors[field] && (
                  <p id={`${id}-erro`} className={FIELD_ERROR} role="alert">
                    {errors[field]}
                  </p>
                )}
              </div>
            );
          })}
          <div className={FIELD}>
            <label className={LABEL} htmlFor={`fn-${piece.id}-dia`}>Dia (de 1 a {duracaoDias ?? 60})</label>
            <input className={`${INPUT} max-w-28`} id={`fn-${piece.id}-dia`} type="text" inputMode="numeric" value={draft.dia} disabled={saving} onChange={(e) => setField('dia', e.target.value)} aria-invalid={errors.dia ? true : undefined} aria-describedby={errors.dia ? `fn-${piece.id}-dia-erro` : undefined} />
            {errors.dia && (
              <p id={`fn-${piece.id}-dia-erro`} className={FIELD_ERROR} role="alert">
                {errors.dia}
              </p>
            )}
          </div>
          {saveError && (
            <p className={FIELD_ERROR} role="alert">
              {saveError}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className={btn('primary', 'sm')} disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
            <button type="button" className={btn('quiet', 'sm')} disabled={saving} onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
