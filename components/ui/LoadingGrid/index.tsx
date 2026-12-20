'use client';

import SkeletonCard from '@/components/ui/SkeletonCard';

/** Esqueleto de uma tela de números enquanto a leitura chega. */
export default function LoadingGrid() {
  return (
    <section className="grid grid-cols-12 items-stretch gap-4" aria-busy="true" aria-label="Carregando">
      <SkeletonCard className="col-span-12 min-[1000px]:col-span-8 min-[1000px]:row-span-2" />
      <SkeletonCard className="col-span-12 min-[640px]:[@media(max-width:999px)]:col-span-6 min-[1000px]:col-span-4" />
      <SkeletonCard className="col-span-12 min-[640px]:[@media(max-width:999px)]:col-span-6 min-[1000px]:col-span-4" />
      <SkeletonCard className="col-span-12 min-[1000px]:col-span-8" />
    </section>
  );
}
