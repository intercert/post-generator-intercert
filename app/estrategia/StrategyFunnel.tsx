'use client';

import { useEffect, useRef, useState } from 'react';
import {
  STRATEGY_GRAPHIC_COLORS,
  STRATEGY_GRAPHIC_COLORS_LIGHT,
  layerLabel,
  strategyFileName,
  strategyGraphicGeometry,
  strategySvg,
  type GraphicBox,
  type StrategyGraphicLayout
} from '@/lib/strategy/graphic';
import type { StrategyView } from '@/lib/strategy/types';
import { useTheme } from '@/lib/use-theme';
import { btn, FOCUS_RING, HINT } from '@/app/_agencia/ui';

/** Abaixo desta largura o desenho largo encolhe demais; usa o desenho de celular. */
const NARROW_BELOW = 820;

/** Desenha o SVG num canvas e devolve o PNG. */
async function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas indisponível');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG vazio'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** O funil de vendas desenhado: responsivo, com escolha de camada (clique ou teclado) e download em PNG. */
export default function StrategyFunnel({ estrategia, selected, onSelect }: { estrategia: StrategyView; selected: number | null; onSelect: (indice: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<StrategyGraphicLayout>('largo');
  const [downloading, setDownloading] = useState(false);
  const [failed, setFailed] = useState(false);
  const { mode } = useTheme();

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setLayout(entry.contentRect.width < NARROW_BELOW ? 'estreito' : 'largo'));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const cores = mode === 'light' ? STRATEGY_GRAPHIC_COLORS_LIGHT : STRATEGY_GRAPHIC_COLORS;
  const svg = strategySvg(estrategia, cores, layout);
  const geometry = strategyGraphicGeometry(estrategia.camadas.length, layout);
  const percent = (value: number, total: number) => `${(value / total) * 100}%`;
  const position = ({ x, y, width, height }: GraphicBox) => ({
    left: percent(x, geometry.width),
    top: percent(y, geometry.height),
    width: percent(width, geometry.width),
    height: percent(height, geometry.height)
  });
  const overlay = (indice: number) =>
    `absolute p-0 border-[3px] rounded-[14px] bg-transparent cursor-pointer ${selected === indice ? 'border-ink' : 'border-transparent hover:border-line-strong'} ${FOCUS_RING}`;

  // O PNG sai sempre no desenho largo, que é o de apresentar
  async function download(claro: boolean) {
    setDownloading(true);
    setFailed(false);
    try {
      const { width, height } = strategyGraphicGeometry(estrategia.camadas.length, 'largo');
      const png = await svgToPng(strategySvg(estrategia, claro ? STRATEGY_GRAPHIC_COLORS_LIGHT : STRATEGY_GRAPHIC_COLORS, 'largo'), width, height);
      const url = URL.createObjectURL(png);
      const link = document.createElement('a');
      link.href = url;
      link.download = strategyFileName(estrategia.titulo, claro);
      link.click();
      // Alguns navegadores só começam o download depois do clique voltar
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setFailed(true);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <figure className="flex flex-col gap-3 min-w-0 m-0">
      <div ref={box} className="w-full min-w-0">
        <div className="relative w-full max-w-[1200px] mx-auto overflow-hidden border border-line rounded-(--radius-card)">
          {/* O SVG é montado aqui mesmo, com todo texto escapado */}
          <div className="[&>svg]:block [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: svg }} />
          {geometry.layers.map((layer, i) => (
            <div key={i}>
              <button
                type="button"
                className={overlay(i)}
                /* Só o corpo do anel: a boca e a base elípticas, e o nome da camada de cima, invadem a área vizinha */
                style={position({ ...layer.ring, y: layer.ring.y + Math.round(layer.top * 0.06) + 18, height: layer.ring.height - Math.round(layer.top * 0.06) - Math.round(layer.bottom * 0.06) - 8 })}
                aria-pressed={selected === i}
                aria-label={layerLabel(estrategia.camadas[i], i)}
                onClick={() => onSelect(i)}
              />
              {/* O cartão também escolhe a camada com o mouse ou o toque; no teclado basta o botão do anel */}
              <button type="button" tabIndex={-1} aria-hidden="true" className={overlay(i)} style={position(layer.card)} onClick={() => onSelect(i)} />
            </div>
          ))}
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className={HINT}>Toque ou clique numa camada para escolhê-la.</span>
        <span className="flex flex-wrap gap-2">
          <button type="button" className={btn('quiet', 'sm')} disabled={downloading} onClick={() => download(false)}>
            {downloading ? 'Gerando PNG…' : 'Baixar PNG'}
          </button>
          <button type="button" className={btn('quiet', 'sm')} disabled={downloading} onClick={() => download(true)}>
            Baixar PNG claro
          </button>
        </span>
      </figcaption>
      {failed && (
        <p role="alert" className="text-danger text-[0.8125rem] font-medium">
          Não foi possível gerar o PNG neste navegador. Tente de novo.
        </p>
      )}
    </figure>
  );
}
