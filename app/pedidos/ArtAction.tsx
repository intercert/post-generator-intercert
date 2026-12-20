'use client';

import { useUsdRate } from '@/lib/money/use-rate';
import { usdTextToBrl } from '@/lib/money/rate';
import './pedidos.css';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Slides from '@/app/_agencia/Slides';
import { ART_STEPS, artPhase, artStepAt, carouselConfirmText, confirmText, placementLabel, type ArtPhase } from '@/lib/agents/art-action-view';
import { artImageHref, calendarHref, carouselCostText, carouselView, postHref, readArtOutput, type ArtCostEstimate, type ArtTaskView } from '@/lib/agents/art-types';
import { readPostDraft } from '@/lib/agents/order-output';
import { PUBLISHABLE_FORMATS } from '@/lib/publishing/constants';
import type { TaskView } from '@/lib/agents/task-types';
import { ART_THUMB, btn } from '@/app/_agencia/ui';
import { getArt, requestArt, type ArtInfo } from './art-client';
import { ACTIONS, HINT, NOTE_FAILED, NOTE } from './ui';

const POLL_MS = 4000;

/** A caixa do Diretor de arte dentro do cartão da tarefa. */
const BOX = 'flex flex-col gap-2.5 mt-1 px-3.5 py-3 border border-line rounded-(--radius-control) bg-surface';

/** Uma etapa da geração da arte: o marcador (✓, bolinha que pulsa ou círculo vazio) é o ::before. */
const STEP_STATE: Record<'feita' | 'atual' | 'falta', string> = {
  feita: "text-muted before:content-['✓'] before:text-ok",
  atual: "text-ink font-semibold before:content-[''] before:w-2 before:h-2 before:rounded-full before:bg-accent before:animate-[pd-pulse_1.1s_ease-in-out_infinite] motion-reduce:before:animate-none",
  falta: "text-muted before:content-[''] before:w-2 before:h-2 before:rounded-full before:border before:border-line-strong"
};

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** A arte pronta: miniatura (pela rota de imagem que já existe), título, dia no calendário e quem a fez. */
function ArtReady({ arte, publish = false }: { arte: NonNullable<ArtTaskView['arte']>; publish?: boolean }) {
  const canPublish = publish && PUBLISHABLE_FORMATS.includes(arte.formatId);
  return (
    <div className="grid grid-cols-[96px_1fr] items-start gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={ART_THUMB} src={arte.imagem} alt={`Arte do post “${arte.titulo}”`} loading="lazy" />
      <div className="flex flex-col gap-1 min-w-0">
        <h4 className="font-display text-[1rem] font-semibold leading-[1.25] [overflow-wrap:anywhere]">{arte.titulo}</h4>
        <p className="text-muted text-[0.8125rem]">{placementLabel(arte.date, arte.slot)}</p>
        {arte.imageProvider && <p className="text-muted text-[0.8125rem]">Imagem: {arte.imageProvider}</p>}
        <div className={ACTIONS}>
          <Link className={btn('quiet', 'sm')} href={calendarHref(arte.date)}>
            Ver no calendário
          </Link>
          <Link className={btn(canPublish ? 'primary' : 'quiet', 'sm')} href={postHref(arte.date, arte.slot)}>
            {canPublish ? 'Publicar ou agendar' : 'Abrir o post'}
          </Link>
        </div>
      </div>
    </div>
  );
}

export interface ArtPanelProps {
  phase: ArtPhase;
  arte: ArtTaskView | null;
  estimativa: ArtCostEstimate | null;
  /** Segundos de espera, para marcar a etapa. */
  seconds: number;
  confirming: boolean;
  error: string | null;
  /** Quantos slides tem o rascunho; 0 quando não é carrossel. */
  slides?: number;
  /** O slide que o dono pediu para refazer; nulo quando é tudo o que falta. */
  only?: number | null;
  onAsk: (slide?: number) => void;
  onConfirm: () => void;
  onCancel: () => void;
  /** Na própria tela de Aprovações: não há link para ela, só o aviso. */
  inInbox?: boolean;
}

/** O bloco do Diretor de arte dentro do cartão de um post aprovado. Só desenha; quem tem o estado é `ArtAction`. */
export function ArtPanel({ phase, arte, estimativa, seconds, confirming, error, slides = 0, only = null, onAsk, onConfirm, onCancel, inInbox = false }: ArtPanelProps) {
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

/** Conta os segundos enquanto `active`; quem usa troca a `key` para zerar a contagem. */
function Elapsed({ active, children }: { active: boolean; children: (seconds: number) => React.ReactNode }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return <>{children(seconds)}</>;
}

/** O Diretor de arte num post aprovado: botão com o custo, andamento e a arte pronta. */
export function PostArt({ taskId, slides, onDone }: { taskId: string; slides: number; onDone?: () => void }) {
  const [info, setInfo] = useState<ArtInfo | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [only, setOnly] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Muda para reler o estado no servidor (depois de um erro e a cada volta da leitura de acompanhamento). */
  const [reads, setReads] = useState(0);

  useEffect(() => {
    let alive = true;
    getArt(taskId)
      .then((next) => {
        if (!alive) return;
        setInfo(next);
        setLoadFailed(false);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(messageOf(e, 'Não foi possível ler o estado da arte.'));
        setLoadFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [taskId, reads]);

  const phase = artPhase({ loading: info === null && !loadFailed, failedToLoad: loadFailed && info === null, imageConfigured: info?.imagemConfigurada ?? false, working, arte: info?.arte ?? null });
  const generating = phase === 'gerando';

  // Uma arte que começou em outra visita (ou outra aba) continua sendo acompanhada
  useEffect(() => {
    // No carrossel a leitura segue mesmo enquanto esta tela espera: os slides aparecem um a um
    if (!generating || (working && !slides)) return;
    const timer = setInterval(() => setReads((n) => n + 1), POLL_MS);
    return () => clearInterval(timer);
  }, [generating, working, slides]);

  async function generate() {
    setConfirming(false);
    setError(null);
    setWorking(true);
    try {
      const arte = await requestArt(taskId, only ?? undefined);
      setInfo((prev) => (prev ? { ...prev, arte } : prev));
      if (slides) setReads((n) => n + 1);
      onDone?.();
    } catch (e) {
      setError(messageOf(e, 'Não foi possível gerar a arte.'));
      setReads((n) => n + 1);
    } finally {
      setWorking(false);
    }
  }

  return (
    <Elapsed key={generating ? 'gerando' : 'parado'} active={generating}>
      {(seconds) => (
        <ArtPanel
          phase={phase}
          arte={info?.arte ?? null}
          estimativa={info?.estimativa ?? null}
          seconds={seconds}
          confirming={confirming}
          error={error}
          slides={slides}
          only={only}
          onAsk={(slide) => {
            setError(null);
            setOnly(slide ?? null);
            setConfirming(true);
          }}
          onConfirm={() => void generate()}
          onCancel={() => setConfirming(false)}
          inInbox={Boolean(onDone)}
        />
      )}
    </Elapsed>
  );
}

/**
 * Montado no cartão de cada tarefa de Pedidos. Num `post` aprovado mostra o Diretor de arte (gerar, andamento, arte pronta);
 * num `post` que ainda espera o dono, só avisa; numa tarefa `arte`, a miniatura do que ela entregou.
 */
export default function ArtAction({ task }: { task: TaskView }) {
  if (task.kind === 'post' && task.estado === 'aprovada') return <PostArt taskId={task.id} slides={readPostDraft(task.output)?.slides?.length ?? 0} />;
  if (task.kind === 'post' && task.estado === 'aguardando_aprovacao') {
    return <p className={HINT}>A arte sai depois que você aprovar este texto em Aprovações.</p>;
  }
  if (task.kind === 'arte') {
    const out = readArtOutput(task.output);
    if (!out || task.estado === 'falhou') return null;
    const carrossel = carouselView(task.output);
    return (
      <div className={BOX}>
        <ArtReady arte={{ ...out, imagem: artImageHref(out.date, out.slot) }} publish={task.estado === 'aprovada' && !carrossel} />
        {carrossel && <Slides carrossel={carrossel} />}
      </div>
    );
  }
  return null;
}
