'use client';

import { useState } from 'react';
import { FIELD, LABEL, btn } from '@/styles/agencia';
import ApproveButton from '@/screens/Pipelines/_components/ApproveButton';
import ErrorLine from '@/screens/Pipelines/_components/ErrorLine';
import StepCard from '@/screens/Pipelines/_components/StepCard';
import { INPUT, TEXTAREA } from '@/screens/Pipelines/fields';
import { patchPipeline } from '@/screens/Pipelines/store';
import { useAction } from '@/screens/Pipelines/use-action';
import type { CaptureStepProps } from './types';

export default function CaptureStep({ pipeline }: CaptureStepProps) {
  const [onde, setOnde] = useState<string | null>(null);
  const [campos, setCampos] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const dirty = onde !== null || campos !== null;

  async function send(aprovado?: boolean) {
    const captura = {
      ...(onde === null ? {} : { onde }),
      ...(campos === null ? {} : { campos: campos.split('\n').map((c) => c.trim()).filter(Boolean) })
    };
    const ok = await run(() =>
      patchPipeline(pipeline.id, { ...(dirty ? { captura } : {}), ...(aprovado === undefined ? {} : { aprovar: { passo: 'captura', aprovado } }) })
    );
    if (ok) {
      setOnde(null);
      setCampos(null);
    }
  }

  return (
    <StepCard pipeline={pipeline} step="captura">
      <label className={FIELD}>
        <span className={LABEL}>Onde os contatos chegam</span>
        <input className={INPUT} value={onde ?? pipeline.captura.onde} disabled={busy} onChange={(e) => setOnde(e.target.value)} />
      </label>
      <label className={FIELD}>
        <span className={LABEL}>Dados pedidos (um por linha)</span>
        <textarea className={TEXTAREA} value={campos ?? pipeline.captura.campos.join('\n')} disabled={busy} onChange={(e) => setCampos(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <ApproveButton approved={pipeline.aprovados.includes('captura')} disabled={busy} onApprove={(a) => void send(a)} />
        {dirty && (
          <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => void send()}>
            Salvar alterações
          </button>
        )}
      </div>
      <ErrorLine>{error}</ErrorLine>
    </StepCard>
  );
}
