'use client';

import { useSteps } from '@/hooks/use-onboarding-steps';
import NextLink from '@/components/ui/NextLink';
import type { ProximoPassoProps } from './types';

/** Só o botão do próximo passo, para ficar ao lado da mensagem de "salvo". */
export default function ProximoPasso({ atual, versao = 0 }: ProximoPassoProps) {
  return <NextLink done={useSteps(versao)} atual={atual} />;
}
