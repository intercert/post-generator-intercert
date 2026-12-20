'use client';

import { useDemoMode } from '@/hooks/use-demo';
import DemoBanner from '@/components/ui/DemoBanner';

/** A faixa das telas de números, com a saída do modo de exemplo. */
export default function DemoNote() {
  const { setDemo } = useDemoMode();
  return (
    <DemoBanner actionLabel="Sair do exemplo" onAction={() => setDemo(false)}>
      <strong className="font-semibold">Dados de exemplo.</strong> Estes números são inventados e não são da sua conta.
    </DemoBanner>
  );
}
