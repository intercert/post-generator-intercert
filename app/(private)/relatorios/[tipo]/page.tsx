import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { PN_PAGE } from '@/styles/painel';
import SkeletonCard from '@/components/ui/SkeletonCard';
import { isReportType, REPORT_TYPES } from '@/lib/reports';
import ReportDocument from '@/screens/Resultados/_components/ReportDocument';

export const metadata = { title: 'Relatório' };

// Os três tipos são conhecidos na compilação; as datas vêm da URL e são lidas no navegador (ReportDocument)
export function generateStaticParams() {
  return REPORT_TYPES.map((tipo) => ({ tipo }));
}

/** Confere o tipo da URL e abre o relatório. Fica dentro do Suspense porque lê `params`. */
async function Report({ params }: { params: PageProps<'/relatorios/[tipo]'>['params'] }) {
  const { tipo } = await params;
  if (!isReportType(tipo)) notFound();
  return <ReportDocument tipo={tipo} />;
}

/** Página do relatório, feita para "Imprimir / salvar em PDF" do navegador. Os números vêm de /api/relatorios. */
export default function ReportPage({ params }: PageProps<'/relatorios/[tipo]'>) {
  return (
    <Suspense
      fallback={
        <main className={`${PN_PAGE} rp-doc`} aria-busy="true">
          <SkeletonCard />
        </main>
      }
    >
      <Report params={params} />
    </Suspense>
  );
}
