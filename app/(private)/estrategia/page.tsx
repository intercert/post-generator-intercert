import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { legacyHref } from '@/lib/campaign/steps';

export const metadata = { title: 'Estratégia' };

// Esta tela virou parte do caminho da Campanha; o endereço antigo continua levando até lá, com os mesmos parâmetros.
export default function StrategyPage({ searchParams }: PageProps<'/estrategia'>) {
  // Ler searchParams pede Suspense com cacheComponents
  return (
    <Suspense fallback={null}>
      <Redirect searchParams={searchParams} />
    </Suspense>
  );
}

async function Redirect({ searchParams }: Pick<PageProps<'/estrategia'>, 'searchParams'>): Promise<never> {
  redirect(legacyHref('/estrategia', await searchParams));
}
