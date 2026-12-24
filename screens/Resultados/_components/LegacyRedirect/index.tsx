import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { legacyHref } from '../../view-state';
import type { LegacyRedirectProps } from './types';

/** Lê os parâmetros do pedido (por isso fica dentro do Suspense) e manda para Resultados. */
async function Go({ from, searchParams }: LegacyRedirectProps): Promise<never> {
  redirect(legacyHref(from, await searchParams));
}

/** Endereço de uma tela que virou parte de Resultados: continua valendo, com os mesmos parâmetros. */
export default function LegacyRedirect(props: LegacyRedirectProps) {
  return (
    <Suspense fallback={null}>
      <Go {...props} />
    </Suspense>
  );
}
