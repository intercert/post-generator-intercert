import { Suspense } from 'react';
import ProductChat from '@/screens/Produtos/_components/ProductChat';

export const metadata = { title: 'Conversa do produto' };

async function Product({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A chave reinicia a conversa da tela ao trocar de produto
  return <ProductChat key={id} id={id} />;
}

export default function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <Product params={params} />
    </Suspense>
  );
}
