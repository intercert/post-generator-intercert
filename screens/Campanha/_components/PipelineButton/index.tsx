'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { btn } from '@/styles/agencia';
import { campaignHref } from '@/lib/campaign/steps';
import { createPipeline, listPipelines } from '@/lib/pipeline/client';
import type { PipelineButtonProps } from './types';

/** O próximo passo do Criar: leva a estratégia para um pipeline; se ela já tem um, abre o que existe. */
export default function PipelineButton({ estrategiaId }: PipelineButtonProps) {
  const router = useRouter();
  const [existing, setExisting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listPipelines()
      .then((list) => {
        const found = list.find((p) => p.estrategiaId === estrategiaId);
        if (!cancelled && found) setExisting(found.id);
      })
      // Sem a lista, o botão de criar continua valendo
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [estrategiaId]);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const pipeline = await createPipeline(estrategiaId);
      setExisting(pipeline.id);
      router.push(campaignHref({ passo: 'acompanhar', id: pipeline.id }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível criar o pipeline.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {existing ? (
        <Link className={btn('primary', 'sm')} href={campaignHref({ passo: 'acompanhar', id: existing })}>
          Próximo: Acompanhar
        </Link>
      ) : (
        <button type="button" className={btn('primary', 'sm')} disabled={busy} onClick={() => void create()}>
          {busy ? 'Criando…' : 'Acompanhar esta estratégia'}
        </button>
      )}
      {error && (
        <p className="w-full m-0 text-danger text-[0.875rem]" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
