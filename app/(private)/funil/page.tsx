import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { legacyHref } from '@/lib/campaign/steps';

export const metadata = { title: 'Funil' };

// Esta tela virou parte do caminho da Campanha; o endereço antigo continua levando até lá, com os mesmos parâmetros.
export default function FunnelPage({ searchParams }: PageProps<'/funil'>) {
  // Ler searchParams pede Suspense com cacheComponents
  return (
    <Suspense fallback={null}>
      <Redirect searchParams={searchParams} />
    </Suspense>
  );
}

async function Redirect({ searchParams }: Pick<PageProps<'/funil'>, 'searchParams'>): Promise<never> {
  redirect(legacyHref('/funil', await searchParams));
}
