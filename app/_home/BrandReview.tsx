import { useState } from 'react';
import type { BrandReview as Review, ReviewPoint } from '@/lib/agents/brand-review-types';
import {
  canApplySuggestion,
  countsLine,
  KIND_LABELS,
  orderPoints,
  pointKey,
  SEVERITY_LABELS,
  VERDICT_HEADLINES,
  VERDICT_LABELS
} from '@/lib/review-view';
import type { ReviewState } from './use-brand-review';
import { cn } from '@/lib/utils';
import {
  CP_BTN_GHOST_SM,
  CP_CARD,
  CP_ERROR,
  CP_HINT,
  CP_MONO_LABEL,
  CP_REVIEW,
  CP_REVIEW_APPLIED,
  CP_REVIEW_COUNTS,
  CP_REVIEW_FOOT,
  CP_REVIEW_HEAD,
  CP_REVIEW_HEADLINE,
  CP_REVIEW_LINE,
  CP_REVIEW_LIST,
  CP_REVIEW_META,
  CP_REVIEW_POINT,
  CP_REVIEW_QUOTE,
  CP_REVIEW_SEV,
  CP_REVIEW_SUMMARY,
  CP_REVIEW_VERDICT,
  CP_SKEL,
  CP_SKEL_LINE,
  CP_TITLE
} from '@/styles/criar-post';

/**
 * "Revisão da marca": o parecer do agente Revisor sobre o texto do post. Só sugere: nada aqui bloqueia a publicação e
 * "Aplicar sugestão" troca o trecho na legenda da tela, sem salvar (a legenda é salva quando o dono a edita ou publica).
 */
export default function BrandReview({
  state,
  caption,
  onRun,
  onApply
}: {
  state: ReviewState;
  /** A legenda como está na tela agora; decide se uma sugestão ainda pode ser aplicada. */
  caption: string;
  onRun: () => void;
  onApply: (point: ReviewPoint) => void;
}) {
  const review = state.status === 'done' ? state.review : null;
  // As sugestões aplicadas valem para este parecer; um parecer novo recomeça a lista
  const [appliedIn, setAppliedIn] = useState<{ review: Review | null; keys: string[] }>({ review: null, keys: [] });
  const applied = appliedIn.review === review ? appliedIn.keys : [];
  const loading = state.status === 'loading';

  function apply(point: ReviewPoint) {
    onApply(point);
    setAppliedIn({ review, keys: [...applied, pointKey(point)] });
  }

  return (
    <section className={cn(CP_CARD, CP_REVIEW)} aria-labelledby="revisao-titulo" aria-busy={loading}>
      <header className={CP_REVIEW_HEAD}>
        <div>
          <p className={CP_MONO_LABEL}>Agente Revisor de marca</p>
          <h2 id="revisao-titulo" className={CP_TITLE}>
            Revisão da marca
          </h2>
        </div>
        {review && (
          <span className={CP_REVIEW_VERDICT} data-verdict={review.veredito}>
            {VERDICT_LABELS[review.veredito]}
          </span>
        )}
      </header>

      {state.status === 'idle' && (
        <p className={CP_HINT}>O Revisor ainda não conferiu este texto contra a identidade da empresa.</p>
      )}

      {loading && (
        <div role="status">
          <p className={CP_HINT}>Conferindo o texto com a identidade da empresa…</p>
          <div className={CP_SKEL} aria-hidden="true">
            <i className={cn(CP_SKEL_LINE, 'w-[96%]')} />
            <i className={cn(CP_SKEL_LINE, 'w-[88%]')} />
            <i className={cn(CP_SKEL_LINE, 'w-[92%]')} />
          </div>
        </div>
      )}

      {state.status === 'error' && (
        <p role="alert" className={CP_ERROR}>
          {state.message}
        </p>
      )}

      {review && (
        <>
          <div className={CP_REVIEW_SUMMARY}>
            <p className={CP_REVIEW_HEADLINE}>{VERDICT_HEADLINES[review.veredito]}</p>
            {review.parecer && <p className={CP_HINT}>{review.parecer}</p>}
            {review.pontos.length > 0 && <p className={CP_REVIEW_COUNTS}>{countsLine(review.pontos)}</p>}
          </div>

          {review.pontos.length === 0 ? (
            <p className={CP_HINT}>Nenhum ponto encontrado no texto.</p>
          ) : (
            <ol className={CP_REVIEW_LIST}>
              {orderPoints(review.pontos).map((point, index) => {
                const key = pointKey(point);
                const done = applied.includes(key);
                return (
                  <li key={`${index}-${key}`} className={CP_REVIEW_POINT} data-severity={point.gravidade}>
                    <p className={CP_REVIEW_META}>
                      <span className={CP_REVIEW_SEV}>{SEVERITY_LABELS[point.gravidade]}</span>
                      <span className={CP_MONO_LABEL}>{KIND_LABELS[point.tipo]}</span>
                    </p>
                    {point.trecho && <q className={CP_REVIEW_QUOTE}>{point.trecho}</q>}
                    <p className={CP_REVIEW_LINE}>{point.motivo}</p>
                    {point.sugestao !== null && (
                      <p className={CP_REVIEW_LINE}>
                        <span className={CP_MONO_LABEL}>Sugestão</span> {point.sugestao}
                      </p>
                    )}
                    {point.sugestao !== null &&
                      (done ? (
                        <p className={CP_REVIEW_APPLIED}>Sugestão aplicada na legenda.</p>
                      ) : canApplySuggestion(point, caption) ? (
                        <button
                          type="button"
                          className={CP_BTN_GHOST_SM}
                          onClick={() => apply(point)}
                          aria-label={`Aplicar sugestão: trocar “${point.trecho}” por “${point.sugestao}”`}
                        >
                          Aplicar sugestão
                        </button>
                      ) : (
                        <p className={CP_HINT}>Este trecho não está na legenda; ajuste no texto da arte ou gere de novo.</p>
                      ))}
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}

      <footer className={CP_REVIEW_FOOT}>
        <button type="button" className={CP_BTN_GHOST_SM} onClick={onRun} disabled={loading}>
          {state.status === 'idle' ? 'Revisar agora' : state.status === 'error' ? 'Tentar de novo' : 'Revisar de novo'}
        </button>
        <p className={cn(CP_HINT, 'flex-[1_1_220px]')}>O Revisor só sugere: quem decide é você. Ele confere o texto, não a imagem.</p>
      </footer>
    </section>
  );
}
