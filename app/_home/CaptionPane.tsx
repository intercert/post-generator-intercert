import { useRef, useState } from 'react';
import { LAYOUT_LABELS } from '@/lib/brand';
import { ICON_SPARKLE } from '@/components/nav-icons';
import { captionCounter, splitHashtags, writtenWithLine } from './caption-view';
import type { CopyState, GeneratedPost } from './types';

/**
 * A legenda gerada, ao lado da arte: texto com as hashtags em destaque (um toque o abre para editar), contador,
 * "Escrita com <IA> · <tom da marca>", copiar e baixar. Sem post, mostra o vazio ou o esqueleto de carregamento.
 */
export default function CaptionPane({
  current,
  loading,
  generatedNow,
  tone,
  caption,
  copyState,
  onCaptionChange,
  onCaptionBlur,
  onCopy
}: {
  current: GeneratedPost | null;
  loading: boolean;
  /** true quando o post acabou de ser gerado nesta tela; false quando é o post salvo do dia. */
  generatedNow: boolean;
  /** Tom de voz da marca, ou nulo enquanto ela não foi configurada. */
  tone: string | null;
  caption: string;
  copyState: CopyState;
  onCaptionChange: (caption: string) => void;
  onCaptionBlur: () => void;
  onCopy: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  if (!current || loading) {
    return (
      <div className="cp-caption" data-state={loading ? 'loading' : 'empty'}>
        <div className="cp-caption-head">
          <span className="cp-mono-label">Legenda gerada</span>
        </div>
        {loading ? (
          <div className="cp-skel" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        ) : (
          <p className="cp-caption-empty">A legenda aparece aqui, com as hashtags, e dá para editar antes de publicar.</p>
        )}
      </div>
    );
  }

  const captionFormat = current.format;
  const counter = captionCounter(caption.length, captionFormat.captionLimit);
  const parts = splitHashtags(caption);
  const label = captionFormat.hasCaption ? 'Legenda gerada' : 'Texto de apoio';

  function startEditing() {
    setEditing(true);
    // O campo só existe depois da renderização
    requestAnimationFrame(() => {
      const area = areaRef.current;
      if (!area) return;
      area.focus();
      area.setSelectionRange(area.value.length, area.value.length);
    });
  }

  return (
    <div className="cp-caption" data-state="ready">
      <div className="cp-caption-head">
        {editing ? (
          <label className="cp-mono-label" htmlFor="legenda">
            {label}
          </label>
        ) : (
          <span className="cp-mono-label">{label}</span>
        )}
        <span className="cp-counter" data-over={counter.over} id="legenda-contador">
          {counter.text}
        </span>
      </div>

      {editing ? (
        <textarea
          id="legenda"
          ref={areaRef}
          className="cp-input cp-caption-edit"
          value={caption}
          onChange={(e) => onCaptionChange(e.target.value)}
          onBlur={() => {
            setEditing(false);
            onCaptionBlur();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') e.currentTarget.blur();
          }}
          aria-describedby="legenda-contador"
        />
      ) : (
        <>
          {/* Lido, o texto é um botão: um toque abre o campo de edição */}
          <button type="button" className="cp-caption-view" onClick={startEditing} aria-describedby="legenda-contador">
            <span className="sr-only">Editar a legenda: </span>
            {caption ? (
              parts.map((p, i) =>
                p.hashtag ? (
                  <span key={i} className="cp-hashtag">
                    {p.text}
                  </span>
                ) : (
                  <span key={i}>{p.text}</span>
                )
              )
            ) : (
              <span className="cp-caption-empty">Sem texto. Toque para escrever.</span>
            )}
          </button>
        </>
      )}
      {!captionFormat.hasCaption && (
        <p className="cp-hint">Este formato não tem legenda. Use o texto de apoio se precisar de uma mensagem junto.</p>
      )}

      <div className="cp-caption-actions">
        <button type="button" className="cp-btn cp-btn-ghost cp-btn-sm" onClick={startEditing} hidden={editing}>
          Editar
        </button>
        <button type="button" className={`cp-btn cp-btn-ghost cp-btn-sm${copyState === 'copied' ? ' is-ok' : ''}`} onClick={onCopy}>
          {copyState === 'copied'
            ? 'Copiado'
            : copyState === 'failed'
              ? 'Não foi possível copiar'
              : captionFormat.hasCaption
                ? 'Copiar legenda'
                : 'Copiar texto'}
        </button>
        <a className="cp-btn cp-btn-ghost cp-btn-sm" href={current.imageUrl} download={current.fileName}>
          Baixar PNG
        </a>
      </div>

      <div className="cp-caption-foot">
        <p className="cp-confirm">
          {generatedNow ? 'Pronto' : 'Post salvo deste dia'} ·{' '}
          {current.imageProvider.includes('arte completa')
            ? 'arte criada pela IA com referências'
            : `layout ${LAYOUT_LABELS[current.layout]}`}
        </p>
        <p className="cp-written">
          <span aria-hidden="true">{ICON_SPARKLE}</span>
          {writtenWithLine(current.usedProvider, tone)}
        </p>
      </div>
    </div>
  );
}
