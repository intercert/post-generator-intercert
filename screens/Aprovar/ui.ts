// Estilos da página pública de aprovação do cliente. As classes ficam escritas por inteiro para o Tailwind achá-las.

/**
 * A coluna da página. O cliente sempre vê o tema claro, qualquer que seja o do navegador do dono: as variáveis do
 * tema são refeitas aqui e valem para tudo o que está dentro (os utilitários leem `var(--ink)` etc. no elemento).
 * A classe `ac-page` fica só como marca para a regra `body:has(.ac-page)` de aprovar.css (fundo da janela inteira).
 */
export const PAGE =
  'ac-page scheme-light [--bg:#f7f7f8] [--ink:#0a0a0b] [--ink-soft:#52525b] [--surface:#ffffff] [--surface-high:#efeff2] [--surface-variant:#e4e4e9] [--line:#e4e4e7] [--line-strong:#71717a] [--accent-text:var(--brand-ink,#0043cc)] [--accent-hover:var(--brand-hover,#1a63ff)] [--accent-wash:color-mix(in_srgb,var(--brand,#0052ff)_9%,#ffffff)] [--danger:#ba1a1a] flex flex-col gap-4 min-h-dvh max-w-[600px] mx-auto pt-5 px-4 pb-[calc(32px_+_env(safe-area-inset-bottom))] min-[640px]:pt-10 bg-background text-ink font-sans';

export const CARD = 'flex flex-col gap-4 p-4 border border-line rounded-2xl bg-surface';

/** Título de uma seção dentro de um cartão. */
export const CARD_H2 = 'mb-1.5 font-display text-[1rem] font-semibold';

/** Título e texto de um aviso ou de uma resposta enviada (o cartão fica alinhado à esquerda). */
export const NOTICE_TITLE = 'font-display text-[1.25rem] font-[650]';
export const NOTICE_TEXT = 'text-muted leading-[1.5]';
