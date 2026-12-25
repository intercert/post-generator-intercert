import { Suspense } from 'react';
import Produtos from '@/screens/Produtos';

export default function ProdutosLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<main aria-busy="true" />}>
      <Produtos>{children}</Produtos>
    </Suspense>
  );
}
