'use client';

import { useSearchParams } from 'next/navigation';
import { EYEBROW, PAGE } from '@/app/_agencia/ui';
import { TOUCH } from '@/app/estrategia/touch';
import PipelineDetail from './PipelineDetail';
import PipelineList from './PipelineList';

/** Pipelines: uma estratégia posta em prática, passo a passo. `?id=` abre um. */
export default function PipelinesApp() {
  const id = useSearchParams().get('id');
  return (
    <main className={`${PAGE} ${TOUCH}`}>
      <header>
        <span className={EYEBROW}>Planejar</span>
        <h1 className="mt-1 mb-1.5 font-display text-[clamp(1.75rem,1.2rem_+_1.6vw,2.25rem)] font-semibold leading-[1.15]">{id ? 'Pipeline' : 'Pipelines ativos'}</h1>
        <p className="max-w-[46rem] text-muted text-[0.9375rem]">Cada estratégia vira cinco passos: imagem, postagem, captura, atendimento e resultado. Nada é gerado nem publicado sem o seu clique.</p>
      </header>
      {/* A chave zera os rascunhos ao trocar de pipeline */}
      {id ? <PipelineDetail key={id} id={id} /> : <PipelineList />}
    </main>
  );
}
