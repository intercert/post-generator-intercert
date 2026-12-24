import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { legacyHref } from '@/lib/campaign/steps';

export const metadata = { title: 'Pesquisa' };

// Esta tela virou parte do caminho da Campanha; o endereço antigo continua levando até lá, com os mesmos parâmetros.
export default function ResearchPage({ searchParams }: PageProps<'/pesquisa'>) {
  // Ler searchParams pede Suspense com cacheComponents
  return (
    <Suspense fallback={null}>
      <Redirect searchParams={searchParams} />
    </Suspense>
  );
}

async function Redirect({ searchParams }: Pick<PageProps<'/pesquisa'>, 'searchParams'>): Promise<never> {
  redirect(legacyHref('/pesquisa', await searchParams));
}
