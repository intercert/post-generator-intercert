const HEAT_CELL = 'inline-block h-4 w-4 rounded-[6px]';

/** Escala de cores do mapa de calor. */
export default function HeatScale() {
  return (
    <div className="flex items-center gap-2 text-muted font-mono text-[0.75rem]" aria-hidden="true">
      Menos
      <i className={HEAT_CELL} style={{ background: 'var(--surface-variant)' }} />
      <i className={HEAT_CELL} style={{ background: 'color-mix(in srgb, var(--brand) 40%, var(--surface-variant))' }} />
      <i className={HEAT_CELL} style={{ background: 'var(--brand)' }} />
      <i className={HEAT_CELL} style={{ background: 'var(--pop-fill)' }} />
      Mais
    </div>
  );
}
