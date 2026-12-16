import { NETWORK_LABELS, type PostFormat } from '@/lib/formats';
import type { GeneratedPost, Step } from './types';

/** A arte: no tamanho (proporção) do formato, com o estado vazio, o de carregamento e o aviso de formato diferente. */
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
  const state = loading ? 'loading' : current ? 'ready' : 'empty';
  return (
    <div className="cp-art-col">
      <div
        className="cp-art"
        data-state={state}
        aria-busy={loading}
      >
        {current && !loading && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="cp-art-img" src={current.imageUrl} alt={`Arte do post: ${current.titulo}`} />
        )}

        {showEmpty && (
          <div className="cp-art-empty">
            <strong>
              {shown.width} × {shown.height}
            </strong>
            <span>Escolha o tema e toque em Gerar post para ver a arte aqui.</span>
          </div>
        )}

        {loading && (
          <div className="cp-art-loading">
            <span>{stepMessage}</span>
            <ol className="cp-steps" aria-hidden="true">
              <li data-state={step === 'texto' ? 'now' : 'done'}>Texto</li>
              <li data-state={step === 'arte' ? 'now' : 'next'}>Arte</li>
            </ol>
          </div>
        )}

        {hasSafeArea && (
          <>
            <span className="safe safe-top" aria-hidden="true" />
            <span className="safe safe-bottom" aria-hidden="true" />
          </>
        )}
      </div>
      <p className="cp-art-size">{`${NETWORK_LABELS[shown.network]}, ${shown.label}: ${shown.width} × ${shown.height}`}</p>
      {hasSafeArea && (
        <p className="cp-hint">Faixas tracejadas: a interface do app cobre essas áreas, então nada importante fica nelas.</p>
      )}
      <p className="sr-only" role="status">
        {stepMessage}
      </p>
      {outdated && current && (
        <p className="cp-note" role="status">
          Este post foi feito para {current.format.label} ({NETWORK_LABELS[current.format.network]}). Gere de novo para usar {selected.label}.
        </p>
      )}
    </div>
  );
}
