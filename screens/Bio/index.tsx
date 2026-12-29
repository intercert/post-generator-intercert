import { Suspense } from 'react';
import { PUBLIC_NOTE, PUBLIC_PAGE } from '@/styles/publico';
import BioList from './_components/BioList';
import type { BioScreenProps } from './types';

// PÚBLICA (sem login, `proxy.ts`): a página fixa da bio, com os links ativos de uma empresa.
async function Loaded({ params }: BioScreenProps) {
  const { codigo } = await params;
  return <BioList codigo={codigo} />;
}

export default function BioScreen({ params }: BioScreenProps) {
  return (
    <main className={PUBLIC_PAGE}>
      <Suspense fallback={<p className={PUBLIC_NOTE}>Abrindo…</p>}>
        <Loaded params={params} />
      </Suspense>
    </main>
  );
}
