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
} from './review-view';
import type { ReviewState } from './use-brand-review';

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
    <section className="cp-card cp-review" aria-labelledby="revisao-titulo" aria-busy={loading}>
      <header className="cp-review-head">
        <div>
          <p className="cp-mono-label">Agente Revisor de marca</p>
          <h2 id="revisao-titulo" className="cp-title">
            Revisão da marca
          </h2>
        </div>
        {review && (
          <span className="cp-review-verdict" data-verdict={review.veredito}>
            {VERDICT_LABELS[review.veredito]}
          </span>
        )}
      </header>

      {state.status === 'idle' && (
        <p className="cp-hint">O Revisor ainda não conferiu este texto contra a identidade da empresa.</p>
      )}

      {loading && (
        <div role="status">
          <p className="cp-hint">Conferindo o texto com a identidade da empresa…</p>
          <div className="cp-skel" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>
      )}

      {state.status === 'error' && (
        <p role="alert" className="cp-error">
          {state.message}
        </p>
      )}

      {review && (
        <>
          <div className="cp-review-summary">
            <p className="cp-review-headline">{VERDICT_HEADLINES[review.veredito]}</p>
            {review.parecer && <p className="cp-hint">{review.parecer}</p>}
            {review.pontos.length > 0 && <p className="cp-review-counts">{countsLine(review.pontos)}</p>}
          </div>

          {review.pontos.length === 0 ? (
            <p className="cp-hint">Nenhum ponto encontrado no texto.</p>
          ) : (
            <ol className="cp-review-list">
              {orderPoints(review.pontos).map((point, index) => {
                const key = pointKey(point);
                const done = applied.includes(key);
                return (
                  <li key={`${index}-${key}`} className="cp-review-point" data-severity={point.gravidade}>
                    <p className="cp-review-meta">
                      <span className="cp-review-sev">{SEVERITY_LABELS[point.gravidade]}</span>
                      <span className="cp-mono-label">{KIND_LABELS[point.tipo]}</span>
                    </p>
                    {point.trecho && <q className="cp-review-quote">{point.trecho}</q>}
                    <p className="cp-review-reason">{point.motivo}</p>
                    {point.sugestao !== null && (
                      <p className="cp-review-suggestion">
                        <span className="cp-mono-label">Sugestão</span> {point.sugestao}
                      </p>
                    )}
                    {point.sugestao !== null &&
                      (done ? (
                        <p className="cp-review-applied">Sugestão aplicada na legenda.</p>
                      ) : canApplySuggestion(point, caption) ? (
                        <button
                          type="button"
                          className="cp-btn cp-btn-ghost cp-btn-sm"
                          onClick={() => apply(point)}
                          aria-label={`Aplicar sugestão: trocar “${point.trecho}” por “${point.sugestao}”`}
                        >
                          Aplicar sugestão
                        </button>
                      ) : (
                        <p className="cp-hint">Este trecho não está na legenda; ajuste no texto da arte ou gere de novo.</p>
                      ))}
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}

      <footer className="cp-review-foot">
        <button type="button" className="cp-btn cp-btn-ghost cp-btn-sm" onClick={onRun} disabled={loading}>
          {state.status === 'idle' ? 'Revisar agora' : state.status === 'error' ? 'Tentar de novo' : 'Revisar de novo'}
        </button>
        <p className="cp-hint">O Revisor só sugere: quem decide é você. Ele confere o texto, não a imagem.</p>
      </footer>
    </section>
  );
}
