'use client';

import './arte.css';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ART_STEPS, artPhase, artStepAt, confirmText, placementLabel, type ArtPhase } from '@/lib/agents/art-action-view';
import { artImageHref, CALENDAR_HREF, postHref, readArtOutput, type ArtCostEstimate, type ArtTaskView } from '@/lib/agents/art-types';
import type { TaskView } from '@/lib/agents/task-types';
import { getArt, requestArt, type ArtInfo } from './art-client';

const POLL_MS = 4000;

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

/** A arte pronta: miniatura (pela rota de imagem que já existe), título, dia no calendário e quem a fez. */
function ArtReady({ arte }: { arte: NonNullable<ArtTaskView['arte']> }) {
  return (
    <div className="pa-ready">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pa-thumb" src={arte.imagem} alt={`Arte do post “${arte.titulo}”`} loading="lazy" />
      <div className="pa-meta">
        <h4>{arte.titulo}</h4>
        <p>{placementLabel(arte.date, arte.slot)}</p>
        {arte.imageProvider && <p>Imagem: {arte.imageProvider}</p>}
        <div className="pd-actions">
          <Link className="btn btn-quiet btn-small" href={CALENDAR_HREF}>
            Ver no calendário
          </Link>
          <Link className="btn btn-quiet btn-small" href={postHref(arte.date, arte.slot)}>
            Abrir o post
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
  onAsk: () => void;
  onConfirm: () => void;
  onCancel: () => void;
}

/** O bloco do Diretor de arte dentro do cartão de um post aprovado. Só desenha; quem tem o estado é `ArtAction`. */
export function ArtPanel({ phase, arte, estimativa, seconds, confirming, error, onAsk, onConfirm, onCancel }: ArtPanelProps) {
  const cost = estimativa?.texto ?? 'sem estimativa de preço';
  const step = artStepAt(seconds);

  if (phase === 'carregando') return <div className="pa-box"><p className="pd-hint">Conferindo se a arte deste post já foi pedida…</p></div>;
  if (phase === 'erro') return <div className="pa-box"><p className="pd-note" data-estado="falhou" role="alert">{error ?? 'Não foi possível ler o estado da arte.'}</p></div>;

  return (
    <div className="pa-box" aria-label="Diretor de arte">
      <p className="pa-title">Diretor de arte</p>

      {phase === 'sem-ia' && <p className="pd-hint">Nenhuma IA de imagem está configurada no servidor. Adicione a chave (OpenAI ou Gemini) para gerar a arte.</p>}

      {(phase === 'pedir' || phase === 'falhou') && (
        <>
          {phase === 'falhou' && (
            <p className="pd-note" data-estado="falhou" role="alert">
              {arte?.nota ?? 'A arte não foi gerada.'} Nada foi salvo no calendário.
            </p>
          )}
          {error && (
            <p className="pd-note" data-estado="falhou" role="alert">
              {error}
            </p>
          )}
          {confirming ? (
            <>
              <p className="pa-cost">{confirmText(cost)}</p>
              <div className="pd-actions">
                <button type="button" className="btn btn-primary btn-small" onClick={onConfirm}>
                  Confirmar e gerar
                </button>
                <button type="button" className="btn btn-quiet btn-small" onClick={onCancel}>
                  Agora não
                </button>
              </div>
            </>
          ) : (
            <>
              {phase === 'pedir' && <p className="pd-hint">O texto foi aprovado. A arte ainda não foi criada: o custo aparece antes de gerar.</p>}
              <div className="pd-actions">
                <button type="button" className="btn btn-primary btn-small" onClick={onAsk}>
                  {phase === 'falhou' ? 'Tentar de novo' : 'Gerar a arte'}
                </button>
              </div>
            </>
          )}
        </>
      )}

      {phase === 'gerando' && (
        <>
          <ol className="pa-steps" role="status" aria-live="polite" aria-label="Andamento da arte">
            {ART_STEPS.map((s, i) => (
              <li key={s.texto} data-state={i < step ? 'feita' : i === step ? 'atual' : 'falta'}>
                {s.texto}
              </li>
            ))}
          </ol>
          <p className="pd-hint">Pode levar alguns minutos. As etapas são aproximadas; você pode sair desta tela, a arte continua sendo feita.</p>
        </>
      )}

      {phase === 'entregue' && arte?.arte && (
        <>
          <ArtReady arte={arte.arte} />
          <p className="pd-hint">O post já está no calendário como rascunho. Aprove a arte em Aprovações; publicar é outro passo, só seu.</p>
          {arte.nota && <p className="pd-note">{arte.nota}</p>}
          <div className="pd-actions">
            <Link className="btn btn-quiet btn-small" href="/aprovacoes">
              Ver em Aprovações
            </Link>
          </div>
        </>
      )}

      {phase === 'aprovada' && arte?.arte && (
        <>
          <ArtReady arte={arte.arte} />
          <p className="pd-hint">Arte aprovada. O post continua como rascunho no calendário; publicar é outro passo, só seu.</p>
        </>
      )}

      {phase === 'recusada' && <p className="pd-hint">A arte foi recusada. Abra o post no Criar post para refazê-la.</p>}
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
function PostArt({ task }: { task: TaskView }) {
  const [info, setInfo] = useState<ArtInfo | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Muda para reler o estado no servidor (depois de um erro e a cada volta da leitura de acompanhamento). */
  const [reads, setReads] = useState(0);

  useEffect(() => {
    let alive = true;
    getArt(task.id)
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
  }, [task.id, reads]);

  const phase = artPhase({ loading: info === null && !loadFailed, failedToLoad: loadFailed && info === null, imageConfigured: info?.imagemConfigurada ?? false, working, arte: info?.arte ?? null });
  const generating = phase === 'gerando';

  // Uma arte que começou em outra visita (ou outra aba) continua sendo acompanhada
  useEffect(() => {
    if (!generating || working) return;
    const timer = setInterval(() => setReads((n) => n + 1), POLL_MS);
    return () => clearInterval(timer);
  }, [generating, working]);

  async function generate() {
    setConfirming(false);
    setError(null);
    setWorking(true);
    try {
      const arte = await requestArt(task.id);
      setInfo((prev) => (prev ? { ...prev, arte } : prev));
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
          onAsk={() => {
            setError(null);
            setConfirming(true);
          }}
          onConfirm={() => void generate()}
          onCancel={() => setConfirming(false)}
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
  if (task.kind === 'post' && task.estado === 'aprovada') return <PostArt task={task} />;
  if (task.kind === 'post' && task.estado === 'aguardando_aprovacao') {
    return <p className="pd-hint">A arte sai depois que você aprovar este texto em Aprovações.</p>;
  }
  if (task.kind === 'arte') {
    const out = readArtOutput(task.output);
    if (!out || task.estado === 'falhou') return null;
    return (
      <div className="pa-box">
        <ArtReady arte={{ ...out, imagem: artImageHref(out.date, out.slot) }} />
      </div>
    );
  }
  return null;
}
