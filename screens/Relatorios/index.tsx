'use client';

import { useDemoMode } from '@/hooks/use-demo';
import DemoReports from './_components/DemoReports';
import RealReports from './_components/RealReports';

/** Relatórios da conta. Com o exemplo ligado, os relatórios de mentira; desligado, os calculados na hora dos números coletados. */
export default function ReportsView() {
  const { demo } = useDemoMode();
  return demo ? <DemoReports /> : <RealReports />;
}
