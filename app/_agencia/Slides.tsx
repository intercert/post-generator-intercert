'use client';

import { useState } from 'react';
import { btn } from '@/app/_agencia/ui';
import type { CarouselView } from '@/lib/agents/art-types';
import { slideLabel } from '@/lib/agents/carousel';

/** Baixa um arquivo pelo endereço da imagem (o servidor responde como anexo com `?baixar=1`). */
function download(src: string) {
  const link = document.createElement('a');
  link.href = `${src}?baixar=1`;
  link.download = '';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Os slides de um carrossel: o slide grande, as miniaturas, anterior/próximo e baixar. */
export default function Slides({ carrossel }: { carrossel: CarouselView }) {
  const [chosen, setChosen] = useState(0);
  const { slides, total, prontos } = carrossel;
  const index = Math.min(chosen, total - 1);
  const slide = slides[index];
  if (!slide) return null;
  const name = `${slideLabel(slide.ordem, total)} (${slide.ordem} de ${total})`;

  return (
    <div className="flex flex-col gap-2 min-w-0" aria-label={`Carrossel: ${prontos} de ${total} slides prontos`} role="group">
      {slide.imagem ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="self-center w-full max-w-xs h-auto rounded-(--radius-control) border border-line" src={slide.imagem} alt={`${name}: ${slide.titulo}`} />
      ) : (
        <div className="self-center flex flex-col items-center justify-center gap-1 w-full max-w-xs aspect-[4/5] p-4 text-center rounded-(--radius-control) border border-dashed border-line-strong text-muted text-[0.8125rem]">
          <strong>{slide.titulo}</strong>
          <span>{slide.nota ?? 'Ainda sem imagem.'}</span>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <button type="button" className={btn('quiet', 'sm')} disabled={index === 0} onClick={() => setChosen(index - 1)} aria-label="Slide anterior">
          ‹
        </button>
        <span className="text-muted text-[0.8125rem]" role="status">
          {name}
        </span>
        <button type="button" className={btn('quiet', 'sm')} disabled={index === total - 1} onClick={() => setChosen(index + 1)} aria-label="Próximo slide">
          ›
        </button>
      </div>

      <ol className="flex gap-1.5 m-0 p-0 list-none overflow-x-auto">
        {slides.map((s, i) => (
          <li key={s.ordem} className="flex-none">
            <button
              type="button"
              className="grid place-items-center w-12 h-15 overflow-hidden rounded-md border border-line bg-surface text-muted text-[0.75rem] aria-[current=true]:border-accent aria-[current=true]:border-2"
              aria-current={i === index}
              aria-label={`Ver ${slideLabel(s.ordem, total)}${s.imagem ? '' : ', sem imagem'}`}
              onClick={() => setChosen(i)}
            >
              {s.imagem ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="size-full object-cover" src={s.imagem} alt="" loading="lazy" />
              ) : (
                s.ordem
              )}
            </button>
          </li>
        ))}
      </ol>

      {prontos > 0 && (
        <div className="flex flex-wrap gap-2">
          {slide.imagem && (
            <button type="button" className={btn('quiet', 'sm')} onClick={() => download(slide.imagem!)}>
              Baixar este slide
            </button>
          )}
          <button type="button" className={btn('quiet', 'sm')} onClick={() => slides.forEach((s) => s.imagem && download(s.imagem))}>
            Baixar todos os prontos
          </button>
        </div>
      )}
    </div>
  );
}
