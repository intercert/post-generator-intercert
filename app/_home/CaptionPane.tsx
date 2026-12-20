import { useRef, useState } from 'react';
import { LAYOUT_LABELS } from '@/lib/brand';
import { ICON_SPARKLE } from '@/components/ui/NavIcons';
import { captionCounter, splitHashtags, writtenWithLine } from '@/lib/caption-view';
import type { CopyState, GeneratedPost } from '@/lib/generate/screen-types';
import { cn } from '@/lib/utils';
import {
  CP_BTN_GHOST_OK_SM,
  CP_BTN_GHOST_SM,
  CP_CAPTION,
  CP_CAPTION_EDIT,
  CP_CAPTION_EMPTY,
  CP_CAPTION_FOOT,
  CP_CAPTION_HEAD,
  CP_CAPTION_VIEW,
  CP_CONFIRM,
  CP_COUNTER,
  CP_HINT,
  CP_INPUT,
  CP_MONO_LABEL,
  CP_ROW,
  CP_SKEL,
  CP_SKEL_LINE,
  CP_WRITTEN
} from '@/styles/criar-post';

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
      <div className={CP_CAPTION} data-state={loading ? 'loading' : 'empty'}>
        <div className={CP_CAPTION_HEAD}>
          <span className={CP_MONO_LABEL}>Legenda gerada</span>
        </div>
        {loading ? (
          <div className={CP_SKEL} aria-hidden="true">
            <i className={cn(CP_SKEL_LINE, 'w-[96%]')} />
            <i className={cn(CP_SKEL_LINE, 'w-[88%]')} />
            <i className={cn(CP_SKEL_LINE, 'w-[92%]')} />
            <i className={cn(CP_SKEL_LINE, 'w-[52%]')} />
          </div>
        ) : (
          <p className={CP_CAPTION_EMPTY}>A legenda aparece aqui, com as hashtags, e dá para editar antes de publicar.</p>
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
    <div className={CP_CAPTION} data-state="ready">
      <div className={CP_CAPTION_HEAD}>
        {editing ? (
          <label className={CP_MONO_LABEL} htmlFor="legenda">
            {label}
          </label>
        ) : (
          <span className={CP_MONO_LABEL}>{label}</span>
        )}
        <span className={CP_COUNTER} data-over={counter.over} id="legenda-contador">
          {counter.text}
        </span>
      </div>

      {editing ? (
        <textarea
          id="legenda"
          ref={areaRef}
          className={cn(CP_INPUT, CP_CAPTION_EDIT)}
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
          <button type="button" className={CP_CAPTION_VIEW} onClick={startEditing} aria-describedby="legenda-contador">
            <span className="sr-only">Editar a legenda: </span>
            {caption ? (
              parts.map((p, i) =>
                p.hashtag ? (
                  <span key={i} className="text-accent-text">
                    {p.text}
                  </span>
                ) : (
                  <span key={i}>{p.text}</span>
                )
              )
            ) : (
              <span className={CP_CAPTION_EMPTY}>Sem texto. Toque para escrever.</span>
            )}
          </button>
        </>
      )}
      {!captionFormat.hasCaption && (
        <p className={CP_HINT}>Este formato não tem legenda. Use o texto de apoio se precisar de uma mensagem junto.</p>
      )}

      <div className={CP_ROW}>
        <button type="button" className={CP_BTN_GHOST_SM} onClick={startEditing} hidden={editing}>
          Editar
        </button>
        <button type="button" className={copyState === 'copied' ? CP_BTN_GHOST_OK_SM : CP_BTN_GHOST_SM} onClick={onCopy}>
          {copyState === 'copied'
            ? 'Copiado'
            : copyState === 'failed'
              ? 'Não foi possível copiar'
              : captionFormat.hasCaption
                ? 'Copiar legenda'
                : 'Copiar texto'}
        </button>
        <a className={CP_BTN_GHOST_SM} href={current.imageUrl} download={current.fileName}>
          Baixar PNG
        </a>
      </div>

      <div className={CP_CAPTION_FOOT}>
        <p className={CP_CONFIRM}>
          {generatedNow ? 'Pronto' : 'Post salvo deste dia'} ·{' '}
          {current.imageProvider.includes('arte completa')
            ? 'arte criada pela IA com referências'
            : `layout ${LAYOUT_LABELS[current.layout]}`}
        </p>
        <p className={CP_WRITTEN}>
          <span aria-hidden="true">{ICON_SPARKLE}</span>
          {writtenWithLine(current.usedProvider, tone)}
        </p>
      </div>
    </div>
  );
}
