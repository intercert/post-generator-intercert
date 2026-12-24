'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CARD, HINT, btn } from '@/styles/agencia';
import DemoBanner from '@/components/ui/DemoBanner';
import { campaignHref } from '@/lib/campaign/steps';
import { healthOf, isDemoId } from '@/lib/pipeline-screen';
import { useDemoMode } from '@/hooks/use-demo';
import { listPipelines } from '@/lib/pipeline/client';
import { DEMO_IDS, usePipeline } from '@/screens/Pipelines/store';
import DemoChip from '@/screens/Pipelines/_components/DemoChip';
import HealthChip from '@/screens/Pipelines/_components/HealthChip';
import DeleteButton from '@/screens/Pipelines/_components/DeleteButton';
import Steps from '@/screens/Pipelines/_components/Steps';
import { messageOf } from '@/screens/Pipelines/use-action';
import type { ListState, CardProps, DemoCardProps } from './types';

function Card({ pipeline, onRemoved }: CardProps) {
  return (
    <li className="min-w-0 flex flex-col gap-2">
      <Link
        href={campaignHref({ passo: 'acompanhar', id: pipeline.id })}
        className={`${CARD} gap-3 flex-1 text-ink no-underline hover:border-accent focus-visible:outline-2! focus-visible:outline-accent!`}
      >
        <span className="flex flex-wrap items-center gap-1.5">
          <HealthChip health={healthOf(pipeline)} />
          {isDemoId(pipeline.id) && <DemoChip />}
        </span>
        <h2 className="font-display text-[1.125rem] font-semibold [overflow-wrap:anywhere]">{pipeline.titulo}</h2>
        <Steps aprovados={pipeline.aprovados} />
      </Link>
      {!isDemoId(pipeline.id) && <DeleteButton pipeline={pipeline} onDeleted={onRemoved} />}
    </li>
  );
}

function DemoCard({ id }: DemoCardProps) {
  const pipeline = usePipeline(id);
  return pipeline ? <Card pipeline={pipeline} /> : null;
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 m-0 p-0 list-none';
const NOTE = 'flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 border border-dashed border-line-strong rounded-(--radius-control) bg-surface text-muted text-[0.8125rem]';

/** "Pipelines ativos". Com os dados de exemplo ligados, mostra também três fictícios. */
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
          {!demo && (
            <button type="button" className={btn('quiet', 'sm')} onClick={() => setDemo(true)}>
              Ver um exemplo
            </button>
          )}
        </div>
      )}
      {real.length > 0 && (
        <ul className={GRID}>
          {real.map((p) => (
            <Card key={p.id} pipeline={p} onRemoved={() => setList((l) => (l.status === 'ok' ? { status: 'ok', itens: l.itens.filter((i) => i.id !== p.id) } : l))} />
          ))}
        </ul>
      )}
      {list.status === 'ok' && real.length === 0 && !demo && (
        <div className={`${CARD} items-start gap-3`}>
          <p className="text-[0.9375rem]">Você ainda não tem pipelines. Monte um plano, vá até “Criar” e toque em “Acompanhar esta estratégia”.</p>
          <div className="flex flex-wrap gap-2">
            <Link className={btn('primary', 'sm')} href={campaignHref({ passo: 'plano' })}>
              Ir para o Plano
            </Link>
            <button type="button" className={btn('quiet', 'sm')} onClick={() => setDemo(true)}>
              Ver um exemplo
            </button>
          </div>
        </div>
      )}
      {demo && (
        <section className="flex flex-col gap-3" aria-label="Dados de exemplo">
          <DemoBanner actionLabel="Sair do exemplo" onAction={() => setDemo(false)}>
            <strong className="font-semibold">Dados de exemplo.</strong> Estes três pipelines são fictícios: o que você mudar neles fica só na tela.
          </DemoBanner>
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
