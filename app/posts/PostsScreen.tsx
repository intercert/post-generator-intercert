'use client';

import { useDemoMode } from '@/lib/use-demo';
import DemoPosts from './DemoPosts';
import PostsGrid from './PostsGrid';

/** Com os dados de exemplo ligados mostra o desenho completo; desligado, a lista real dos posts publicados. */
export default function PostsScreen() {
  const { demo } = useDemoMode();
  if (demo) return <DemoPosts />;
  return (
    <main className="shell">
      <PostsGrid />
    </main>
  );
}
