import type { BoardPatternProps } from './types';

const hexagon = (cx: number, cy: number, r: number) =>
  [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (Math.PI / 180) * (60 * i - 30);
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    })
    .join(' ');

/** Desenho de fundo da faixa da marca: usa o motivo da própria identidade (hexágonos, círculos ou nada). */
export default function BoardPattern({ kind }: BoardPatternProps) {
  if (kind === 'nenhum' || kind === 'grade') return null;
  return (
    <svg className="absolute inset-0 h-full w-full fill-on-brand [fill-opacity:0.09] pointer-events-none" viewBox="0 0 600 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      {kind === 'hexagonos' ? (
        <>
          <polygon points={hexagon(470, 60, 118)} />
          <polygon points={hexagon(574, 214, 118)} />
          <polygon points={hexagon(366, 214, 118)} />
        </>
      ) : (
        <>
          <circle cx="500" cy="90" r="120" />
          <circle cx="400" cy="230" r="90" />
        </>
      )}
    </svg>
  );
}
