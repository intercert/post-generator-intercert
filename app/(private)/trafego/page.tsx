import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { legacyHref } from '@/lib/campaign/steps';

export const metadata = { title: 'Tráfego pago' };

// Esta tela virou parte do caminho da Campanha; o endereço antigo continua levando até lá, com os mesmos parâmetros.
export default function TrafficPage({ searchParams }: PageProps<'/trafego'>) {
  // Ler searchParams pede Suspense com cacheComponents
  return (
    <Suspense fallback={null}>
      <Redirect searchParams={searchParams} />
    </Suspense>
  );
}

async function Redirect({ searchParams }: Pick<PageProps<'/trafego'>, 'searchParams'>): Promise<never> {
  redirect(legacyHref('/trafego', await searchParams));
}
