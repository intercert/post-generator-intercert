import type { StepKey } from '@/lib/handoff/onboarding';

export interface ComeceAquiProps {
  /** A tela em que o quadro está. */
  atual?: StepKey;
  versao?: string | number;
  ocultarQuandoCompleto?: boolean;
}
