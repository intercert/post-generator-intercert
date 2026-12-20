'use client';

import { useState } from 'react';
import { FIELD, HINT, LABEL, btn } from '@/styles/agencia';
import CopyButton from '@/components/ui/CopyButton';
import type { PipelineView } from '@/lib/pipeline/types';
import { isDemoId } from '@/lib/pipeline-screen';
import CalendarStep from '@/screens/Pipelines/_components/CalendarStep';
import ApproveButton from '@/screens/Pipelines/_components/ApproveButton';
import ErrorLine from '@/screens/Pipelines/_components/ErrorLine';
import StepCard from '@/screens/Pipelines/_components/StepCard';
import { INPUT, TEXTAREA } from '@/screens/Pipelines/fields';
import { patchPipeline } from '@/screens/Pipelines/store';
import { useAction } from '@/screens/Pipelines/use-action';
import type { PostStepProps } from './types';

const POST_FIELDS = [
  ['legenda', 'Legenda'],
  ['cta', 'Chamada para ação (CTA)'],
  ['verba', 'Verba (sugestão: o anúncio é criado por você na Meta)'],
  ['publico', 'Público'],
  ['quando', 'Quando publicar']
] as const;

export default function PostStep({ pipeline }: PostStepProps) {
  // Só o que foi editado; o resto segue o que está gravado (inclusive uma sugestão aplicada)
  const [draft, setDraft] = useState<Partial<PipelineView['postagem']>>({});
  const { busy, error, run } = useAction();
  const value = { ...pipeline.postagem, ...draft };
  const dirty = POST_FIELDS.some(([k]) => value[k] !== pipeline.postagem[k]);

  async function send(aprovado?: boolean) {
    const ok = await run(() =>
      patchPipeline(pipeline.id, {
        ...(dirty ? { postagem: draft } : {}),
        ...(aprovado === undefined ? {} : { aprovar: { passo: 'postagem', aprovado } })
      })
    );
    if (ok) setDraft({});
  }

  return (
    <StepCard pipeline={pipeline} step="postagem">
      {POST_FIELDS.map(([key, label]) => (
        <label key={key} className={FIELD}>
          <span className={LABEL}>{label}</span>
          {key === 'legenda' ? (
            <textarea className={`${TEXTAREA} min-h-36`} value={value[key]} disabled={busy} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
          ) : (
            <input className={INPUT} value={value[key]} disabled={busy} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
          )}
        </label>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <ApproveButton approved={pipeline.aprovados.includes('postagem')} disabled={busy} onApprove={(a) => void send(a)} />
        {dirty && (
          <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => void send()}>
            Salvar alterações
          </button>
        )}
        <span className="inline-flex items-center gap-2">
          <CopyButton text={value.legenda} label="a legenda" />
          <span className={HINT}>legenda</span>
        </span>
      </div>
      {/* A arte e os textos do exemplo são inventados: não vão para o calendário de verdade */}
      {!isDemoId(pipeline.id) && <CalendarStep pipeline={pipeline} post={value} />}
      <ErrorLine>{error}</ErrorLine>
    </StepCard>
  );
}
