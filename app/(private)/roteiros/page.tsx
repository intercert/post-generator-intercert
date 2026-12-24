import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { redirectHref } from '@/screens/CriarPost/modes';

/** Roteiros virou um modo do Criar post: o link antigo continua valendo, com os parâmetros (?pedido=, ?id=). */
async function ToCreate({ searchParams }: Pick<PageProps<'/roteiros'>, 'searchParams'>) {
  redirect(redirectHref('roteiro', await searchParams));
  return null;
}

export default function VideoScriptsPage({ searchParams }: PageProps<'/roteiros'>) {
  return (
    <Suspense>
      <ToCreate searchParams={searchParams} />
    </Suspense>
  );
}
