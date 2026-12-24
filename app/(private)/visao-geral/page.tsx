import { Suspense } from 'react';
import LoadingGrid from '@/components/ui/LoadingGrid';
import ResultsScreen from '@/screens/Resultados';
import { PN_PAGE } from '@/styles/painel';

export const metadata = { title: 'Resultados' };

/** A tela lê a visão e o período do endereço (`useSearchParams`), por isso fica dentro do Suspense. */
export default function ResultsPage() {
  return (
    <Suspense
      fallback={
        <main className={PN_PAGE} aria-busy="true">
          <LoadingGrid />
        </main>
      }
    >
      <ResultsScreen />
    </Suspense>
  );
}
