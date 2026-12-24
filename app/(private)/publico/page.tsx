import LegacyRedirect from '@/screens/Resultados/_components/LegacyRedirect';

// Público virou uma visão de Resultados; o endereço antigo continua levando até lá.
export default function AudiencePage({ searchParams }: PageProps<'/publico'>) {
  return <LegacyRedirect from="publico" searchParams={searchParams} />;
}
