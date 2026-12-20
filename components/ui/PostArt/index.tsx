'use client';

import { useEffect, useState } from 'react';
import { artPhase } from '@/lib/agents/art-action-view';
import { getArt, requestArt, type ArtInfo } from './art-client';
import ArtPanel from '@/components/ui/ArtPanel';
import type { PostArtProps } from './types';

const POLL_MS = 4000;

const messageOf = (error: unknown, fallback: string) => (error instanceof Error ? error.message : fallback);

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
export default function PostArt({ taskId, slides, onDone }: PostArtProps) {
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
