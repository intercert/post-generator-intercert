'use client';

import { useDemoMode } from '@/hooks/use-demo';
import DemoStories from './_components/DemoStories';
import RealStories from './_components/RealStories';

/** Stories dos últimos 30 dias. Ligado, o exemplo (resumo e retenção por quadro); desligado, os stories reais. */
export default function StoriesView() {
  const { demo } = useDemoMode();
  // Desligado: os stories reais da conta (coletados pelo job de 3 em 3 horas)
  return demo ? <DemoStories /> : <RealStories />;
}
