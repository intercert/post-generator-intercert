'use client';

import { useDemoMode } from '@/hooks/use-demo';
import DemoOverview from './_components/DemoOverview';
import RealOverview from './_components/RealOverview';

/** Visão geral da conta: dados de exemplo quando o modo está ligado; senão, os números reais da Meta. */
export default function OverviewView() {
  const { demo } = useDemoMode();
  return demo ? <DemoOverview /> : <RealOverview />;
}
