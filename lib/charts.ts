// Gráficos do painel em SVG e CSS próprios, sem biblioteca. As cores vêm das variáveis do tema.

/** Caminho suave (Catmull-Rom convertido em Bézier) por uma lista de pontos. */
export function smoothPath(points: readonly (readonly [number, number])[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0][0]} ${points[0][1]}`;
  let d = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/** Leva uma série para pontos em uma caixa; `min` e `max` comuns deixam duas séries comparáveis. */
export function toPoints(series: readonly number[], width: number, top: number, bottom: number, min: number, max: number): [number, number][] {
  const span = max - min || 1;
  return series.map((v, i) => [series.length === 1 ? width : (i * width) / (series.length - 1), bottom - ((v - min) / span) * (bottom - top)]);
}
