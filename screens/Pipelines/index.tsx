'use client';

import { useSearchParams } from 'next/navigation';
import PipelineDetail from '@/screens/Pipelines/_components/PipelineDetail';
import PipelineList from '@/screens/Pipelines/_components/PipelineList';

/** Pipelines: uma estratégia posta em prática, passo a passo. `?id=` abre um. */
export default function PipelinesPanel() {
  const id = useSearchParams().get('id');
  // A chave zera os rascunhos ao trocar de pipeline
  return <div className="flex flex-col gap-4 min-w-0">{id ? <PipelineDetail key={id} id={id} /> : <PipelineList />}</div>;
}
