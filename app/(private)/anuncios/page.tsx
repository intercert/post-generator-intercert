import LegacyRedirect from '@/screens/Resultados/_components/LegacyRedirect';

// Anúncios virou uma visão de Resultados; o endereço antigo continua levando até lá.
export default function AdsPage({ searchParams }: PageProps<'/anuncios'>) {
  return <LegacyRedirect from="anuncios" searchParams={searchParams} />;
}
