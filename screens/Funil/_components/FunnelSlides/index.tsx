'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Slides from '@/components/ui/Slides';
import { apiJson } from '@/lib/api-client';
import type { ArtTaskView } from '@/lib/agents/art-types';
import type { FunnelSlidesProps } from './types';

/** Os slides do carrossel no cartão do funil. Só mostra: gerar e refazer ficam em Pedidos. */
export default function FunnelSlides({ requestId }: FunnelSlidesProps) {
  const [list, setList] = useState<ArtTaskView[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    apiJson<{ carrosseis: ArtTaskView[] }>(`/api/agentes/arte?requestId=${encodeURIComponent(requestId)}`, { cache: 'no-store' })
      .then((r) => alive && setList(r.carrosseis))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [requestId]);

  return (
    <div className="flex flex-col gap-2 pt-2.5 border-t border-dashed border-line-strong">
      {list.map((art) => art.carrossel && <Slides key={art.id} carrossel={art.carrossel} />)}
      {failed && <p className="text-muted text-[0.8125rem]">Não foi possível carregar os slides.</p>}
      <Link className="text-accent-text text-[0.8125rem] underline" href="/?modo=pedir">
        {list.length ? 'Abrir nos pedidos' : 'Aprove o texto e gere os slides em “Pedir à equipe”'}
      </Link>
    </div>
  );
}
