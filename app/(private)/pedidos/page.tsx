import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { redirectHref } from '@/screens/CriarPost/modes';

/** Pedidos virou um modo do Criar post: o link antigo continua valendo, com os parâmetros (?objetivo=, ?formato=). */
async function ToCreate({ searchParams }: Pick<PageProps<'/pedidos'>, 'searchParams'>) {
  redirect(redirectHref('pedir', await searchParams));
  return null;
}

export default function OrdersPage({ searchParams }: PageProps<'/pedidos'>) {
  return (
    <Suspense>
      <ToCreate searchParams={searchParams} />
    </Suspense>
  );
}
