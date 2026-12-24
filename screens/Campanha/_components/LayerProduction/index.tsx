'use client';

import Link from 'next/link';
import { useState } from 'react';
import LayerArt from '@/components/ui/LayerArt';
import PlaceInCalendar from '@/components/ui/PlaceInCalendar';
import { CARD, EYEBROW, HINT, btn } from '@/styles/agencia';
import { intentOf, layerDay, scriptHref } from '@/lib/handoff/planning';
import { LAYER_KIND_LABEL, layerPostHref } from '@/lib/strategy/view';
import type { LayerProductionProps } from './types';

/** O que dá para produzir a partir de uma camada da estratégia. Nada é gerado sem o clique. */
export default function LayerProduction({ estrategia, layer, position }: LayerProductionProps) {
  // Camada sem anúncio só carrega as artes quando o dono abre
  const [artOpen, setArtOpen] = useState(false);
  const art = <LayerArt estrategia={estrategia} layer={layer} position={position} />;

  return (
    <article className={`${CARD} gap-3 [overflow-wrap:anywhere]`} aria-label={`Camada ${position}: ${layer.nome}`}>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <span className={EYEBROW}>
            Camada {position} · {LAYER_KIND_LABEL[layer.tipo] ?? layer.tipo}
          </span>
          <h3 className="mt-1 font-display text-[1.125rem] font-semibold">{layer.nome}</h3>
          <p className={`${HINT} m-0`}>{layer.acao}</p>
        </div>
        <Link className={btn('primary', 'sm')} href={layerPostHref({ briefing: { intencao: intentOf(estrategia.briefing.intencao) } }, layer)}>
          Criar post com este tema
        </Link>
      </header>

      <div className="flex flex-wrap items-start gap-2">
        <PlaceInCalendar draft={layerDay(estrategia, layer)} />
        <Link className={btn('quiet', 'sm')} href={scriptHref(estrategia, layer)}>
          Fazer roteiro
        </Link>
      </div>

      {layer.anuncio ? (
        <section className="flex flex-col gap-2 min-w-0" aria-label={`Arte do anúncio: ${layer.nome}`}>
          <h4 className="text-[0.9375rem] font-semibold">Arte do anúncio</h4>
          <p className={`${HINT} m-0`}>Verba e público do anúncio são estimativas. Gerar a arte é opcional e tem custo.</p>
          {art}
        </section>
      ) : (
        <details className="min-w-0" onToggle={(e) => e.currentTarget.open && setArtOpen(true)}>
          <summary className="cursor-pointer text-[0.875rem] font-semibold">Arte e legenda para esta camada (opcional)</summary>
          {artOpen && <div className="mt-2 flex flex-col gap-2 min-w-0">{art}</div>}
        </details>
      )}
    </article>
  );
}
