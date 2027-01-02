import type { Metadata } from 'next';
import Home from '@/screens/Inicio';

export const metadata: Metadata = { title: 'Início' };

export default function Page() {
  return <Home />;
}
