import LegacyRedirect from '@/screens/Resultados/_components/LegacyRedirect';

// Posts virou a visão Publicações de Resultados; o endereço antigo continua levando até lá.
export default function PostsPage({ searchParams }: PageProps<'/posts'>) {
  return <LegacyRedirect from="posts" searchParams={searchParams} />;
}
