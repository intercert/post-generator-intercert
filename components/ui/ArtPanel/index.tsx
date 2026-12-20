'use client';

import { useUsdRate } from '@/hooks/use-rate';
import { usdTextToBrl } from '@/lib/money/rate';
import '@/styles/pedidos.css';
import Link from 'next/link';
import Slides from '@/components/ui/Slides';
import { ART_STEPS, artStepAt, carouselConfirmText, confirmText } from '@/lib/agents/art-action-view';
import { carouselCostText, postHref } from '@/lib/agents/art-types';
import { btn } from '@/styles/agencia';
import { ACTIONS, HINT, NOTE_FAILED, NOTE } from '@/styles/pedidos';
import { BOX } from '@/styles/arte';
import ArtReady from '@/components/ui/ArtReady';
import type { ArtPanelProps } from './types';

/** Uma etapa da geração da arte: o marcador (✓, bolinha que pulsa ou círculo vazio) é o ::before. */
const STEP_STATE: Record<'feita' | 'atual' | 'falta', string> = {
  feita: "text-muted before:content-['✓'] before:text-ok",
  atual: "text-ink font-semibold before:content-[''] before:w-2 before:h-2 before:rounded-full before:bg-accent before:animate-[pd-pulse_1.1s_ease-in-out_infinite] motion-reduce:before:animate-none",
  falta: "text-muted before:content-[''] before:w-2 before:h-2 before:rounded-full before:border before:border-line-strong"
};

/** O bloco do Diretor de arte dentro do cartão de um post aprovado. Só desenha; quem tem o estado é `ArtAction`. */
export default function ArtPanel({ phase, arte, estimativa, seconds, confirming, error, slides = 0, only = null, onAsk, onConfirm, onCancel, inInbox = false }: ArtPanelProps) {
  const carrossel = arte?.carrossel;
  const missing = only ? 1 : slides - (carrossel?.prontos ?? 0);
  const failedSlides = carrossel?.slides.filter((s) => !s.imagem) ?? [];
  const rate = useUsdRate();
  const cost = usdTextToBrl(estimativa?.texto ?? 'sem estimativa de preço', rate);
  const step = artStepAt(seconds);

  if (phase === 'carregando') return <div className={BOX}><p className={HINT}>Conferindo se a arte deste post já foi pedida…</p></div>;
  if (phase === 'erro') return <div className={BOX}><p className={NOTE_FAILED} role="alert">{error ?? 'Não foi possível ler o estado da arte.'}</p></div>;

  return (
    <div className={BOX} aria-label="Diretor de arte">
      <p className="text-muted font-mono text-[0.6875rem] tracking-[0.06em] uppercase">Diretor de arte</p>

      {phase === 'sem-ia' && <p className={HINT}>Nenhuma IA de imagem está configurada no servidor. Adicione a chave (OpenAI ou Gemini) para gerar a arte.</p>}

      {(phase === 'pedir' || phase === 'falhou') && (
        <>
          {phase === 'falhou' && (
            <p className={NOTE_FAILED} role="alert">
              {arte?.nota ?? 'A arte não foi gerada.'} Nada foi salvo no calendário.
            </p>
          )}
          {phase === 'falhou' && carrossel && (
            <>
              <Slides carrossel={carrossel} />
              {!confirming && failedSlides.length > 0 && (
                <div className={ACTIONS}>
                  {failedSlides.map((s) => (
                    <button key={s.ordem} type="button" className={btn('quiet', 'sm')} onClick={() => onAsk(s.ordem)}>
                      Refazer só o slide {s.ordem}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {error && (
            <p className={NOTE_FAILED} role="alert">
              {error}
            </p>
          )}
          {confirming ? (
            <>
              <p className="text-ink text-[0.8125rem] leading-[1.45]">{slides ? carouselConfirmText(carouselCostText(estimativa, missing), missing) : confirmText(cost)}</p>
              <div className={ACTIONS}>
                <button type="button" className={btn('primary', 'sm')} onClick={onConfirm}>
                  Confirmar e gerar
                </button>
                <button type="button" className={btn('quiet', 'sm')} onClick={onCancel}>
                  Agora não
                </button>
              </div>
            </>
          ) : (
            <>
              {phase === 'pedir' && <p className={HINT}>O texto foi aprovado. {slides ? `São ${slides} slides, uma arte para cada` : 'A arte ainda não foi criada'}: o custo aparece antes de gerar.</p>}
              <div className={ACTIONS}>
                <button type="button" className={btn('primary', 'sm')} onClick={() => onAsk()}>
                  {slides ? (phase === 'falhou' ? 'Gerar os slides que faltam' : 'Gerar os slides') : phase === 'falhou' ? 'Tentar de novo' : 'Gerar a arte'}
                </button>
              </div>
            </>
          )}
        </>
      )}

      {phase === 'gerando' && (
        <>
          <ol className="flex flex-col gap-1 m-0 p-0 list-none text-[0.8125rem]" role="status" aria-live="polite" aria-label="Andamento da arte">
            {ART_STEPS.map((s, i) => (
              <li key={s.texto} className={`flex items-center gap-2 ${STEP_STATE[i < step ? 'feita' : i === step ? 'atual' : 'falta']}`} data-state={i < step ? 'feita' : i === step ? 'atual' : 'falta'}>
                {s.texto}
              </li>
            ))}
          </ol>
          {carrossel && (
            <>
              <p className={HINT}>{carrossel.prontos} de {carrossel.total} slides prontos.</p>
              <Slides carrossel={carrossel} />
            </>
          )}
          <p className={HINT}>Pode levar alguns minutos. As etapas são aproximadas; você pode sair desta tela, a arte continua sendo feita.</p>
        </>
      )}

      {phase === 'entregue' && arte?.arte && (
        <>
          <ArtReady arte={arte.arte} />
          {carrossel && <Slides carrossel={carrossel} />}
          {carrossel && <p className={NOTE}>O painel ainda não publica carrossel: baixe os slides e publique pelo aplicativo do Instagram.</p>}
          <p className={HINT}>O post já está no calendário como rascunho. Aprove a arte em Aprovações; publicar é outro passo, só seu.</p>
          {arte.nota && <p className={NOTE}>{arte.nota}</p>}
          {inInbox ? (
            <p className={NOTE}>A arte já está na caixa de Aprovações, esperando você aprovar.</p>
          ) : (
            <div className={ACTIONS}>
              <Link className={btn('quiet', 'sm')} href="/aprovacoes">
                Ver em Aprovações
              </Link>
            </div>
          )}
        </>
      )}

      {phase === 'aprovada' && arte?.arte && (
        <>
          <ArtReady arte={arte.arte} publish={!carrossel} />
          {carrossel && <Slides carrossel={carrossel} />}
          <p className={HINT}>
            {carrossel
              ? 'Arte aprovada. O painel ainda não publica carrossel: baixe os slides e publique pelo aplicativo do Instagram.'
              : 'Arte aprovada. O post está no calendário; publicar ou agendar é o próximo passo, só seu.'}
          </p>
        </>
      )}

      {phase === 'recusada' && (
        <>
          <p className={HINT}>A arte foi recusada. Abra o post no Criar post para refazê-la.</p>
          {arte?.arte && (
            <div className={ACTIONS}>
              <Link className={btn('quiet', 'sm')} href={postHref(arte.arte.date, arte.arte.slot)}>
                Abrir o post para refazer
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
