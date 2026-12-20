'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CARD, HINT, btn } from '@/app/_agencia/ui';
import { DemoBanner } from '@/components/painel/ui';
import { healthOf, isDemoId } from '@/lib/pipeline-screen';
import ImageStep from './ImageStep';
import Overview from './Overview';
import ResultStep from './ResultStep';
import { loadPipeline, usePipeline } from './store';
import { CaptureStep, PostStep, ServiceStep } from './TextSteps';
import { DemoChip, HealthChip, messageOf, Steps } from './ui';

/** Um pipeline aberto: resumo, números, análise e os cinco passos. */
export default function PipelineDetail({ id }: { id: string }) {
  const pipeline = usePipeline(id);
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadPipeline(id).catch((e: unknown) => {
      if (!cancelled) setFailed(messageOf(e));
    });
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const back = (
    <Link className={`${btn('quiet', 'sm')} self-start`} href="/pipelines">
      Voltar aos pipelines
    </Link>
  );

  if (!pipeline) {
    return (
      <>
        {back}
        {failed ? (
          <div className={`${CARD} items-start gap-2`} role="alert">
            <p>Não foi possível abrir o pipeline: {failed}</p>
            <button
              type="button"
              className={btn('primary', 'sm')}
              onClick={() => {
                setFailed(null);
                setAttempt((n) => n + 1);
              }}
            >
              Tentar de novo
            </button>
          </div>
        ) : (
          <p className={HINT} role="status">
            Abrindo o pipeline…
          </p>
        )}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4 min-w-0">
      {back}
      {isDemoId(pipeline.id) && (
        <DemoBanner>
          <strong className="font-semibold">Dados de exemplo.</strong> Aprovar, editar e aplicar valem só na tela, sem gravar nem gastar.
        </DemoBanner>
      )}
      <section className={`${CARD} gap-3`} aria-label="Resumo do pipeline">
        <div className="flex flex-wrap items-center gap-1.5">
          <HealthChip health={healthOf(pipeline)} />
          {isDemoId(pipeline.id) && <DemoChip />}
        </div>
        <h2 className="font-display text-[1.5rem] font-semibold [overflow-wrap:anywhere]">{pipeline.titulo}</h2>
        <Steps aprovados={pipeline.aprovados} />
        {/* <a> e não <Link>: a Estratégia só lê o ?id= quando a tela carrega */}
        <a className={`${btn('quiet', 'sm')} self-start`} href={pipeline.estrategiaId ? `/estrategia?id=${encodeURIComponent(pipeline.estrategiaId)}` : '/estrategia'}>
          {pipeline.estrategiaId ? 'Ver a estratégia' : 'Ir para a Estratégia'}
        </a>
      </section>

      <Overview pipeline={pipeline} />

      <ImageStep pipeline={pipeline} />
      <PostStep pipeline={pipeline} />
      <CaptureStep pipeline={pipeline} />
      <ServiceStep pipeline={pipeline} />
      <ResultStep pipeline={pipeline} />
    </div>
  );
}
