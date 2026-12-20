'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CARD, HINT, btn } from '@/app/_agencia/ui';
import type { PipelineView } from '@/lib/pipeline/types';
import { healthOf, isDemoId } from '@/lib/pipeline-screen';
import { useDemoMode } from '@/lib/use-demo';
import { listPipelines } from './client';
import { DEMO_IDS, usePipeline } from './store';
import { DemoChip, HealthChip, messageOf, Steps } from './ui';

type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ok'; itens: PipelineView[] };

function Card({ pipeline }: { pipeline: PipelineView }) {
  return (
    <li className="min-w-0">
      <Link
        href={`/pipelines?id=${encodeURIComponent(pipeline.id)}`}
        className={`${CARD} gap-3 h-full text-ink no-underline hover:border-accent focus-visible:outline-2! focus-visible:outline-accent!`}
      >
        <span className="flex flex-wrap items-center gap-1.5">
          <HealthChip health={healthOf(pipeline)} />
          {isDemoId(pipeline.id) && <DemoChip />}
        </span>
        <h2 className="font-display text-[1.125rem] font-semibold [overflow-wrap:anywhere]">{pipeline.titulo}</h2>
        <Steps aprovados={pipeline.aprovados} />
      </Link>
    </li>
  );
}

function DemoCard({ id }: { id: string }) {
  const pipeline = usePipeline(id);
  return pipeline ? <Card pipeline={pipeline} /> : null;
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 m-0 p-0 list-none';
const NOTE = 'flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 border border-dashed border-line-strong rounded-(--radius-control) bg-surface text-muted text-[0.8125rem]';

/** "Pipelines ativos". Com os dados de exemplo ligados, ou sem resposta do servidor, mostra também três fictícios. */
export default function PipelineList() {
  const { demo, setDemo } = useDemoMode();
  const [list, setList] = useState<ListState>({ status: 'loading' });

  const load = useCallback(() => {
    listPipelines()
      .then((itens) => setList({ status: 'ok', itens }))
      .catch((e: unknown) => setList({ status: 'error', message: messageOf(e) }));
  }, []);

  useEffect(load, [load]);

  const real = list.status === 'ok' ? list.itens : [];
  const showDemo = demo || list.status === 'error';

  return (
    <>
      {list.status === 'loading' && (
        <p className={HINT} role="status">
          Carregando os pipelines…
        </p>
      )}
      {list.status === 'error' && (
        <div className={NOTE} role="alert">
          <span>Não foi possível ler os seus pipelines: {list.message}</span>
          <button type="button" className={btn('quiet', 'sm')} onClick={load}>
            Tentar de novo
          </button>
        </div>
      )}
      {real.length > 0 && (
        <ul className={GRID}>
          {real.map((p) => (
            <Card key={p.id} pipeline={p} />
          ))}
        </ul>
      )}
      {list.status === 'ok' && real.length === 0 && !demo && (
        <div className={`${CARD} items-start gap-3`}>
          <p className="text-[0.9375rem]">Você ainda não tem pipelines. Abra uma estratégia e toque em “Criar pipeline”.</p>
          <div className="flex flex-wrap gap-2">
            <Link className={btn('primary', 'sm')} href="/estrategia">
              Ir para a Estratégia
            </Link>
            <button type="button" className={btn('quiet', 'sm')} onClick={() => setDemo(true)}>
              Ver um exemplo
            </button>
          </div>
        </div>
      )}
      {showDemo && (
        <section className="flex flex-col gap-3" aria-label="Dados de exemplo">
          <div className={NOTE} role="note">
            <span>
              <strong className="text-ink">Dados de exemplo.</strong> Estes três pipelines são fictícios: o que você mudar neles fica só na tela.
            </span>
            {list.status !== 'error' && (
              <button type="button" className={btn('quiet', 'sm')} onClick={() => setDemo(false)}>
                Esconder os exemplos
              </button>
            )}
          </div>
          <ul className={GRID}>
            {DEMO_IDS.map((id) => (
              <DemoCard key={id} id={id} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
