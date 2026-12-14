import { NETWORK_LABELS, type PostFormat } from '@/lib/formats';
import type { GeneratedPost, Step } from './types';

/** Prévia da arte: a placa no tamanho do formato, o estado vazio ou de carregamento e o aviso de formato diferente. */
export default function Stage({
  shown,
  selected,
  current,
  loading,
  step,
  stepMessage,
  hasSafeArea,
  showEmpty,
  outdated
}: {
  shown: PostFormat;
  selected: PostFormat;
  current: GeneratedPost | null;
  loading: boolean;
  step: Step;
  stepMessage: string;
  hasSafeArea: boolean;
  showEmpty: boolean;
  outdated: boolean;
}) {
  return (
    <>
      <div>
        <div className="stage-head">
          <h2 className="q">Como o post vai ficar?</h2>
          <span className="stage-size">
            {`${NETWORK_LABELS[shown.network]}, ${shown.label}: ${shown.width} × ${shown.height}`}
          </span>
        </div>
      </div>

      <div>
        <div className="desk">
          <div
            className="plate"
            style={
              {
                '--w': shown.width,
                '--h': shown.height,
                '--safe-top': shown.safeTop,
                '--safe-bottom': shown.safeBottom
              } as React.CSSProperties
            }
          >
            <span className="mark mark-tl" aria-hidden="true" />
            <span className="mark mark-tr" aria-hidden="true" />
            <span className="mark mark-bl" aria-hidden="true" />
            <span className="mark mark-br" aria-hidden="true" />

            <div className="sheet" data-empty={!current || loading} aria-busy={loading}>
              {current && !loading && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="sheet-img" src={current.imageUrl} alt={`Arte do post: ${current.titulo}`} />
              )}

              {showEmpty && (
                <div className="sheet-empty">
                  <strong>
                    {shown.width} × {shown.height}
                  </strong>
                  <span>Escolha o tema e toque em Gerar post para ver a arte aqui.</span>
                </div>
              )}

              {loading && (
                <div className="sheet-loading">
                  <div className="sheet-loading-body">
                    <span>{stepMessage}</span>
                    <ol className="steps" aria-hidden="true">
                      <li data-state={step === 'texto' ? 'now' : 'done'}>Texto</li>
                      <li data-state={step === 'arte' ? 'now' : 'next'}>Arte</li>
                    </ol>
                  </div>
                </div>
              )}

              {hasSafeArea && (
                <>
                  <span className="safe safe-top" aria-hidden="true" />
                  <span className="safe safe-bottom" aria-hidden="true" />
                </>
              )}
            </div>
          </div>
        </div>
        {hasSafeArea && (
          <p className="legend">Faixas tracejadas: a interface do app cobre essas áreas, então nada importante fica nelas.</p>
        )}
      </div>

      <p className="notice" role="status">
        {stepMessage}
        {outdated && current
          ? `Este post foi feito para ${current.format.label} (${NETWORK_LABELS[current.format.network]}). Gere de novo para usar ${selected.label}.`
          : ''}
      </p>
    </>
  );
}
