import LegacyRedirect from '@/screens/Resultados/_components/LegacyRedirect';

// Insights virou a visão Publicações de Resultados; o endereço antigo continua levando até lá.
export default function InsightsPage({ searchParams }: PageProps<'/insights'>) {
  return <LegacyRedirect from="insights" searchParams={searchParams} />;
}
