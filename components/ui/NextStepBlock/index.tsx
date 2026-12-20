'use client';

import Link from 'next/link';
import PostArt from '@/components/ui/PostArt';
import { btn } from '@/styles/agencia';
import { SOFT } from '@/styles/aprovacoes';
import type { NextStepBlockProps } from './types';

/** O próximo passo de um item aprovado: gerar a arte ali mesmo (com o custo antes) ou o botão que leva o conteúdo adiante. */
export default function NextStepBlock({ step, onArtDone }: NextStepBlockProps) {
  if (step.tipo === 'arte') {
    return (
      <div className="self-stretch">
        <PostArt taskId={step.taskId} slides={step.slides} onDone={onArtDone} />
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-2">
      <p className={SOFT}>{step.dica}</p>
      <Link className={btn('primary', 'sm')} href={step.href}>
        {step.rotulo}
      </Link>
    </div>
  );
}
