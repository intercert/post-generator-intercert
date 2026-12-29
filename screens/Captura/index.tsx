import { Suspense } from 'react';
import { PUBLIC_NOTE, PUBLIC_PAGE } from '@/styles/publico';
import LinkForm from './_components/LinkForm';
import type { CaptureScreenProps } from './types';

// PÚBLICA (sem login, `proxy.ts`): a página de um link rastreado. Sem cookies nem scripts de terceiros.
async function Loaded({ params }: CaptureScreenProps) {
  const { codigo } = await params;
  return <LinkForm codigo={codigo} />;
}

export default function CaptureScreen({ params }: CaptureScreenProps) {
  return (
    <main className={PUBLIC_PAGE}>
      <Suspense fallback={<p className={PUBLIC_NOTE}>Abrindo…</p>}>
        <Loaded params={params} />
      </Suspense>
    </main>
  );
}
