// Classes dos cartões e das barras, iguais no exemplo e nos números reais.

// Cartão da grade de 12 colunas: ocupa a linha toda e, a partir de 1000px, 6 colunas (ou a linha toda, sem a metade).
export const HALF = 'col-span-12 min-[1000px]:col-span-6';
export const FULL = 'col-span-12';
export const CARD_TITLE = 'flex flex-wrap items-center gap-x-3 gap-y-2';
// Linhas das barras: idade e cidade.
export const AGE_ROW =
  'group grid grid-cols-[52px_minmax(0,1fr)_48px] items-center gap-3 font-mono text-[0.75rem]';
export const AGE_FIRST = 'text-muted group-data-[top=true]:text-ink';
export const AGE_LAST = 'text-right tabular-nums group-data-[top=true]:text-ok';
export const CITY_ROW =
  'grid grid-cols-[minmax(96px,160px)_minmax(0,1fr)_56px] items-center gap-3 text-[0.875rem] data-[muted=true]:text-muted';
export const CITY_SHARE = 'text-right font-mono tabular-nums';
export const HBAR = 'group/bar h-2 overflow-hidden rounded-full bg-surface-variant';
export const HBAR_FILL = 'block h-full rounded-full bg-brand group-data-[muted=true]/bar:bg-line-strong';
