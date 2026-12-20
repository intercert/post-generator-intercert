'use client';

import { HINT } from '@/styles/agencia';
import CopyButton from '@/components/ui/CopyButton';
import ApproveButton from '@/screens/Pipelines/_components/ApproveButton';
import ErrorLine from '@/screens/Pipelines/_components/ErrorLine';
import StepCard from '@/screens/Pipelines/_components/StepCard';
import { patchPipeline } from '@/screens/Pipelines/store';
import { useAction } from '@/screens/Pipelines/use-action';
import type { ServiceStepProps } from './types';

export default function ServiceStep({ pipeline }: ServiceStepProps) {
  const { busy, error, run } = useAction();
  const { mensagens, objecoes } = pipeline.atendimento;
  const items = [
    ...mensagens.map((m) => ({ title: m.titulo, text: m.texto, label: `a mensagem ${m.titulo}` })),
    ...objecoes.map((o) => ({ title: `Se disserem: ${o.objecao}`, text: o.resposta, label: `a resposta para ${o.objecao}` }))
  ];
  return (
    <StepCard pipeline={pipeline} step="atendimento">
      {items.length === 0 && <p className={HINT}>A estratégia não trouxe mensagens para este passo.</p>}
      {items.map((item, i) => (
        <div key={i} className="flex flex-col gap-2 min-w-0 p-3.5 border border-line rounded-(--radius-control) bg-surface-high">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[0.875rem] font-semibold [overflow-wrap:anywhere]">{item.title}</h3>
            <CopyButton text={item.text} label={item.label} />
          </div>
          <p className="text-[0.875rem] whitespace-pre-wrap [overflow-wrap:anywhere]">{item.text}</p>
        </div>
      ))}
      <div>
        <ApproveButton
          approved={pipeline.aprovados.includes('atendimento')}
          disabled={busy}
          onApprove={(aprovado) => void run(() => patchPipeline(pipeline.id, { aprovar: { passo: 'atendimento', aprovado } }))}
        />
      </div>
      <ErrorLine>{error}</ErrorLine>
    </StepCard>
  );
}
