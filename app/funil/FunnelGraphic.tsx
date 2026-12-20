'use client';

import { useEffect, useRef, useState } from 'react';
import { FUNNEL_GRAPHIC_COLORS, FUNNEL_GRAPHIC_COLORS_LIGHT, funnelFileName, funnelGraphicGeometry, funnelSvg, type FunnelGraphicLayout } from '@/lib/agents/funnel-graphic';
import type { FunnelStage, FunnelView } from '@/lib/agents/funnel-types';
import { groupByStage } from '@/lib/agents/funnel-view';
import { useTheme } from '@/hooks/use-theme';
import { btn, FOCUS_RING, HINT } from '@/styles/agencia';

/** Abaixo desta largura o desenho largo encolhe demais; usa o desenho de celular. */
const NARROW_BELOW = 760;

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

/** A imagem do funil: responsiva, com escolha de etapa (clique ou teclado) e download em PNG. */
export default function FunnelGraphic({ funil, selected, onSelect }: { funil: FunnelView; selected: FunnelStage | null; onSelect: (etapa: FunnelStage) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<FunnelGraphicLayout>('largo');
  const [downloading, setDownloading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setLayout(entry.contentRect.width < NARROW_BELOW ? 'estreito' : 'largo'));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // A imagem acompanha o tema da tela, e o PNG sai igual ao que se vê
  const { mode } = useTheme();
  const cores = mode === 'light' ? FUNNEL_GRAPHIC_COLORS_LIGHT : FUNNEL_GRAPHIC_COLORS;
  const svg = funnelSvg(funil, cores, layout);
  const geometry = funnelGraphicGeometry(layout);
  const groups = groupByStage(funil);
  const percent = (value: number, total: number) => `${(value / total) * 100}%`;

  // O PNG sai sempre no desenho largo, que é o de apresentar ao cliente
  async function download() {
    setDownloading(true);
    setFailed(false);
    try {
      const { width, height } = funnelGraphicGeometry('largo');
      const png = await svgToPng(funnelSvg(funil, cores, 'largo'), width, height);
      const url = URL.createObjectURL(png);
      const link = document.createElement('a');
      link.href = url;
      link.download = funnelFileName(funil.titulo);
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
        <div className="relative w-full max-w-[1100px] mx-auto overflow-hidden border border-line rounded-(--radius-card)">
          {/* O SVG é montado aqui mesmo, com todo texto escapado */}
          <div className="[&>svg]:block [&>svg]:w-full [&>svg]:h-auto" dangerouslySetInnerHTML={{ __html: svg }} />
          {geometry.stages.map((stage, i) => (
            <button
              key={stage.etapa}
              type="button"
              className={`absolute p-0 border-[3px] rounded-[14px] bg-transparent cursor-pointer ${selected === stage.etapa ? 'border-ink' : 'border-transparent hover:border-line-strong'} ${FOCUS_RING}`}
              style={{
                left: percent(stage.x, geometry.width),
                top: percent(stage.y, geometry.height),
                width: percent(stage.width, geometry.width),
                height: percent(stage.height, geometry.height)
              }}
              aria-pressed={selected === stage.etapa}
              aria-label={`Etapa ${groups[i].label}. ${groups[i].faixa}. Peças: ${groups[i].counts.total}. Mensagem: ${groups[i].mensagem}. Como medir: ${groups[i].metrica}`}
              onClick={() => onSelect(stage.etapa)}
            />
          ))}
        </div>
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <span className={HINT}>Toque ou clique numa etapa para escolhê-la.</span>
        <button type="button" className={btn('quiet', 'sm')} disabled={downloading} onClick={download}>
          {downloading ? 'Gerando PNG…' : 'Baixar PNG'}
        </button>
      </figcaption>
      {failed && (
        <p role="alert" className="text-danger text-[0.8125rem] font-medium">
          Não foi possível gerar o PNG neste navegador. Tente de novo.
        </p>
      )}
    </figure>
  );
}
