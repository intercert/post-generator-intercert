import { NETWORK_LABELS, type PostFormat } from '@/lib/formats';
import type { GeneratedPost, Step } from '@/lib/generate/screen-types';
import {
  CP_ART,
  CP_ART_COL,
  CP_ART_EMPTY,
  CP_ART_EMPTY_STRONG,
  CP_ART_EMPTY_TEXT,
  CP_ART_LOADING,
  CP_ART_SIZE,
  CP_HINT_FLUSH,
  CP_NOTE,
  CP_STEP,
  CP_STEPS
} from '@/styles/criar-post';

/** Faixas cobertas pela interface do app (Story e Status): listradas, com a borda tracejada. */
const SAFE =
  'absolute inset-x-0 pointer-events-none bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.16)_0_6px,transparent_6px_12px)] border-white border-dashed [filter:drop-shadow(0_0_1px_rgba(11,19,43,0.9))]';
const SAFE_TOP = `${SAFE} top-0 h-[calc(var(--safe-top)_/_var(--h)_*_100%)] border-b-2`;
const SAFE_BOTTOM = `${SAFE} bottom-0 h-[calc(var(--safe-bottom)_/_var(--h)_*_100%)] border-t-2`;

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
    <div className={CP_ART_COL}>
      <div
        className={CP_ART}
        data-state={state}
        aria-busy={loading}
      >
        {current && !loading && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="block w-full h-full object-cover" src={current.imageUrl} alt={`Arte do post: ${current.titulo}`} />
        )}

        {showEmpty && (
          <div className={CP_ART_EMPTY}>
            <strong className={CP_ART_EMPTY_STRONG}>
              {shown.width} × {shown.height}
            </strong>
            <span className={CP_ART_EMPTY_TEXT}>Escolha o tema e toque em Gerar post para ver a arte aqui.</span>
          </div>
        )}

        {loading && (
          <div className={CP_ART_LOADING}>
            <span className="relative">{stepMessage}</span>
            <ol className={CP_STEPS} aria-hidden="true">
              <li className={CP_STEP} data-state={step === 'texto' ? 'now' : 'done'}>
                Texto
              </li>
              <li className={CP_STEP} data-state={step === 'arte' ? 'now' : 'next'}>
                Arte
              </li>
            </ol>
          </div>
        )}

        {hasSafeArea && (
          <>
            <span className={SAFE_TOP} aria-hidden="true" />
            <span className={SAFE_BOTTOM} aria-hidden="true" />
          </>
        )}
      </div>
      <p className={CP_ART_SIZE}>{`${NETWORK_LABELS[shown.network]}, ${shown.label}: ${shown.width} × ${shown.height}`}</p>
      {hasSafeArea && (
        <p className={CP_HINT_FLUSH}>Faixas tracejadas: a interface do app cobre essas áreas, então nada importante fica nelas.</p>
      )}
      <p className="sr-only" role="status">
        {stepMessage}
      </p>
      {outdated && current && (
        <p className={CP_NOTE} role="status">
          Este post foi feito para {current.format.label} ({NETWORK_LABELS[current.format.network]}). Gere de novo para usar {selected.label}.
        </p>
      )}
    </div>
  );
}
