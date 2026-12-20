'use client';

import { useDemoMode } from '@/hooks/use-demo';
import DemoAudience from './_components/DemoAudience';
import RealAudience from './_components/RealAudience';

/** Quem é o público: dados de exemplo quando o modo está ligado; senão, a leitura real da Meta. */
export default function AudienceView() {
  const { demo } = useDemoMode();
  return demo ? <DemoAudience /> : <RealAudience />;
}
