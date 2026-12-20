'use client';

import '@/styles/pedidos.css';
import '@/styles/pedidos.css';
import Slides from '@/components/ui/Slides';
import { artImageHref, carouselView, readArtOutput } from '@/lib/agents/art-types';
import { readPostDraft } from '@/lib/agents/order-output';
import { HINT } from '@/styles/pedidos';
import { BOX } from '@/styles/arte';
import ArtReady from '@/components/ui/ArtReady';
import PostArt from '@/components/ui/PostArt';
import type { ArtActionProps } from './types';

/**
 * Montado no cartão de cada tarefa de Pedidos. Num `post` aprovado mostra o Diretor de arte (gerar, andamento, arte pronta);
 * num `post` que ainda espera o dono, só avisa; numa tarefa `arte`, a miniatura do que ela entregou.
 */
export default function ArtAction({ task }: ArtActionProps) {
  if (task.kind === 'post' && task.estado === 'aprovada') return <PostArt taskId={task.id} slides={readPostDraft(task.output)?.slides?.length ?? 0} />;
  if (task.kind === 'post' && task.estado === 'aguardando_aprovacao') {
    return <p className={HINT}>A arte sai depois que você aprovar este texto em Aprovações.</p>;
  }
  if (task.kind === 'arte') {
    const out = readArtOutput(task.output);
    if (!out || task.estado === 'falhou') return null;
    const carrossel = carouselView(task.output);
    return (
      <div className={BOX}>
        <ArtReady arte={{ ...out, imagem: artImageHref(out.date, out.slot) }} publish={task.estado === 'aprovada' && !carrossel} />
        {carrossel && <Slides carrossel={carrossel} />}
      </div>
    );
  }
  return null;
}
