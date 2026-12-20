'use client';

import PageHeader from '@/components/PageHeader';
import { useSearchParams } from 'next/navigation';
import { PAGE } from '@/app/_agencia/ui';
import { TOUCH } from '@/app/estrategia/touch';
import PipelineDetail from './PipelineDetail';
import PipelineList from './PipelineList';

/** Pipelines: uma estratégia posta em prática, passo a passo. `?id=` abre um. */
export default function PipelinesApp() {
  const id = useSearchParams().get('id');
  return (
    <main className={`${PAGE} ${TOUCH}`}>
      <PageHeader
        href="/pipelines"
        title={id ? 'Pipeline' : undefined}
        description="Cada estratégia vira cinco passos: imagem, postagem, captura, atendimento e resultado. Nada é gerado nem publicado sem o seu clique."
      />
      {/* A chave zera os rascunhos ao trocar de pipeline */}
      {id ? <PipelineDetail key={id} id={id} /> : <PipelineList />}
    </main>
  );
}
