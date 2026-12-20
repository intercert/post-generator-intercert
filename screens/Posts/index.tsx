'use client';

import { useDemoMode } from '@/hooks/use-demo';
import DemoPosts from './_components/DemoPosts';
import RealPosts from './_components/RealPosts';

/** Com os dados de exemplo ligados mostra o desenho completo com números de exemplo; desligado, os posts reais da conta. */
export default function PostsScreen() {
  const { demo } = useDemoMode();
  return demo ? <DemoPosts /> : <RealPosts />;
}
