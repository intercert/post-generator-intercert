'use client';

import Link from 'next/link';
import { placementLabel } from '@/lib/agents/art-action-view';
import { calendarHref, postHref } from '@/lib/agents/art-types';
import { PUBLISHABLE_FORMATS } from '@/lib/publishing/constants';
import { ART_THUMB, btn } from '@/styles/agencia';
import { ACTIONS } from '@/styles/pedidos';
import type { ArtReadyProps } from './types';

/** A arte pronta: miniatura (pela rota de imagem que já existe), título, dia no calendário e quem a fez. */
export default function ArtReady({ arte, publish = false }: ArtReadyProps) {
  const canPublish = publish && PUBLISHABLE_FORMATS.includes(arte.formatId);
  return (
    <div className="grid grid-cols-[96px_1fr] items-start gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={ART_THUMB} src={arte.imagem} alt={`Arte do post “${arte.titulo}”`} loading="lazy" />
      <div className="flex flex-col gap-1 min-w-0">
        <h4 className="font-display text-[1rem] font-semibold leading-[1.25] [overflow-wrap:anywhere]">{arte.titulo}</h4>
        <p className="text-muted text-[0.8125rem]">{placementLabel(arte.date, arte.slot)}</p>
        {arte.imageProvider && <p className="text-muted text-[0.8125rem]">Imagem: {arte.imageProvider}</p>}
        <div className={ACTIONS}>
          <Link className={btn('quiet', 'sm')} href={calendarHref(arte.date)}>
            Ver no calendário
          </Link>
          <Link className={btn(canPublish ? 'primary' : 'quiet', 'sm')} href={postHref(arte.date, arte.slot)}>
            {canPublish ? 'Publicar ou agendar' : 'Abrir o post'}
          </Link>
        </div>
      </div>
    </div>
  );
}
