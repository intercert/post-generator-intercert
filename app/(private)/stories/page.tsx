import LegacyRedirect from '@/screens/Resultados/_components/LegacyRedirect';

// Stories ficam na visão Publicações de Resultados; o endereço antigo continua levando até lá.
export default function StoriesPage({ searchParams }: PageProps<'/stories'>) {
  return <LegacyRedirect from="stories" searchParams={searchParams} />;
}
