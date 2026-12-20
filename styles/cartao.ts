/**
 * Cartão do painel (bento). Na impressão do relatório (`.rp-doc`) vira uma caixa cinza-clara, sem sombra, que não parte entre páginas.
 * Quem usa pode passar `className`: o que vier dele vence (tailwind-merge) e as classes de CSS antigo também.
 */
export const CARD =
  'relative flex flex-col gap-5 min-w-0 p-6 overflow-hidden border border-line rounded-(--radius-card) bg-surface in-[.rp-doc]:print:border-[#cfcfcf] in-[.rp-doc]:print:bg-white in-[.rp-doc]:print:shadow-none in-[.rp-doc]:print:break-inside-avoid';
