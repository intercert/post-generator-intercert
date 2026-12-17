'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { FUNNEL_LIMITS, PIECE_KIND_LABEL, type FunnelPieceEdit, type FunnelPieceView, type FunnelState, type FunnelStageInfo } from '@/lib/agents/funnel-types';
import { NO_DATA, dayLabel, draftOf, pieceActions, pieceInStageRange, textOrNoData, validatePieceEdit, type PieceDraft, type PieceErrors, type PieceField } from '@/lib/agents/funnel-view';
import { ICON_CHECK, ICON_COPY, PIECE_ICONS } from './icons';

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

function CopyButton({ text }: { text: string }) {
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
        className="btn btn-quiet btn-small fn-copy"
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
      {state === 'falhou' && <span className="fn-field-error">Não deu para copiar. Selecione o texto e copie com o teclado.</span>}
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
}: {
  piece: FunnelPieceView;
  estado: FunnelState;
  duracaoDias: number | null;
  stage: FunnelStageInfo | null;
  writing: boolean;
  onWrite: () => void;
  onSave: (edit: FunnelPieceEdit) => Promise<string | null>;
}) {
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

  const chip = actions.apoio
    ? actions.temTexto
      ? { tone: 'ok', text: 'Texto escrito' }
      : { tone: 'neutro', text: 'Sem texto ainda' }
    : actions.enviada
      ? { tone: 'ok', text: 'Enviada à agência' }
      : { tone: 'neutro', text: 'Ainda não enviada' };

  return (
    <li className="fn-piece" data-kind={piece.tipo} data-sent={actions.enviada} aria-label={`${kindLabel}: ${textOrNoData(piece.titulo)}`}>
      <div className="fn-piece-top">
        <span className="fn-kind">
          <span className="fn-kind-icon">{PIECE_ICONS[piece.tipo]}</span>
          {kindLabel}
        </span>
        <span className="fn-day" title={inRange === false ? 'Este dia está fora da faixa da etapa.' : undefined} data-out={inRange === false}>
          {dayLabel(piece.dia)}
        </span>
      </div>

      {!editing && (
        <>
          <h4 className="fn-piece-title">{textOrNoData(piece.titulo)}</h4>
          <dl className="fn-piece-facts">
            <div>
              <dt>Tema</dt>
              <dd>{textOrNoData(piece.tema)}</dd>
            </div>
            <div>
              <dt>Chamada</dt>
              <dd>{textOrNoData(piece.cta)}</dd>
            </div>
          </dl>
          <div className="fn-piece-foot">
            <span className="fn-chip" data-tone={chip.tone}>
              {chip.text}
            </span>
            <div className="fn-piece-actions">
              {actions.editar && (
                <button type="button" ref={editButton} className="btn btn-quiet btn-small" onClick={open}>
                  Editar
                </button>
              )}
              {actions.escrever && (
                <button type="button" className="btn btn-quiet btn-small" disabled={writing} onClick={onWrite}>
                  {writing ? 'Escrevendo…' : actions.temTexto ? 'Escrever de novo' : 'Escrever texto'}
                </button>
              )}
            </div>
          </div>
          {actions.motivo && actions.enviada && <p className="fn-hint">{actions.motivo}</p>}
          {writing && (
            <p className="fn-writing" role="status">
              <i className="fn-dot" aria-hidden="true" />
              Escrevendo o texto da peça…
            </p>
          )}
        </>
      )}

      {actions.apoio && actions.temTexto && piece.texto && (
        <div className="fn-text">
          <div className="fn-text-head">
            <span className="pn-eyebrow">Texto escrito</span>
            <CopyButton text={piece.texto} />
          </div>
          <pre>{piece.texto}</pre>
        </div>
      )}

      {editing && (
        <form className="fn-edit" onSubmit={(e) => void save(e)} onKeyDown={onKeyDown} noValidate aria-label={`Editar a peça ${textOrNoData(piece.titulo)}`}>
          {(['titulo', 'tema', 'cta'] as const).map((field) => {
            const id = `fn-${piece.id}-${field}`;
            const max = field === 'titulo' ? FUNNEL_LIMITS.titulo : field === 'tema' ? FUNNEL_LIMITS.tema : FUNNEL_LIMITS.cta;
            return (
              <div key={field} className="fn-field">
                <label htmlFor={id}>{FIELD_LABEL[field]}</label>
                {field === 'tema' ? (
                  <textarea id={id} rows={3} maxLength={max} value={draft[field]} disabled={saving} onChange={(e) => setField(field, e.target.value)} aria-invalid={errors[field] ? true : undefined} aria-describedby={errors[field] ? `${id}-erro` : undefined} />
                ) : (
                  <input id={id} type="text" maxLength={max} value={draft[field]} disabled={saving} onChange={(e) => setField(field, e.target.value)} autoFocus={field === 'titulo'} aria-invalid={errors[field] ? true : undefined} aria-describedby={errors[field] ? `${id}-erro` : undefined} />
                )}
                {errors[field] && (
                  <p id={`${id}-erro`} className="fn-field-error" role="alert">
                    {errors[field]}
                  </p>
                )}
              </div>
            );
          })}
          <div className="fn-field fn-field-day">
            <label htmlFor={`fn-${piece.id}-dia`}>Dia (de 1 a {duracaoDias ?? 60})</label>
            <input id={`fn-${piece.id}-dia`} type="text" inputMode="numeric" value={draft.dia} disabled={saving} onChange={(e) => setField('dia', e.target.value)} aria-invalid={errors.dia ? true : undefined} aria-describedby={errors.dia ? `fn-${piece.id}-dia-erro` : undefined} />
            {errors.dia && (
              <p id={`fn-${piece.id}-dia-erro`} className="fn-field-error" role="alert">
                {errors.dia}
              </p>
            )}
          </div>
          {saveError && (
            <p className="fn-field-error" role="alert">
              {saveError}
            </p>
          )}
          <div className="fn-actions">
            <button type="submit" className="btn btn-primary btn-small" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
            <button type="button" className="btn btn-quiet btn-small" disabled={saving} onClick={() => setEditing(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
