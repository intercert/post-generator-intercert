'use client';

import PageHeader from '@/components/ui/PageHeader';
import { useSearchParams } from 'next/navigation';
import { PAGE } from '@/styles/agencia';
import { TOUCH } from '@/styles/touch';
import PipelineDetail from '@/screens/Pipelines/_components/PipelineDetail';
import PipelineList from '@/screens/Pipelines/_components/PipelineList';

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
