// Estilos que as telas da agência (Funil, Pedidos, Aprovações e a página do cliente) repartem: botão, título pequeno,
// página e cartão. As classes ficam escritas por inteiro para o Tailwind achá-las.

export type BtnTone = 'primary' | 'quiet' | 'danger';
export type BtnSize = 'md' | 'sm' | 'wide';

const BTN_BASE =
  'inline-flex items-center justify-center border-[1.5px] rounded-full font-semibold no-underline cursor-pointer transition-[background-color,border-color,translate] duration-120 ease-[ease] active:translate-y-px disabled:opacity-50 disabled:cursor-not-allowed';

const BTN_TONE: Record<BtnTone, string> = {
  primary: 'border-transparent bg-accent text-on-accent hover:bg-accent-hover',
  quiet: 'border-line-strong bg-transparent text-ink hover:border-accent-text',
  // Botão calmo com a cor de perigo: a borda e o texto vermelhos, e o fundo avermelhado ao passar o mouse
  danger: 'border-danger bg-transparent text-danger hover:border-danger hover:bg-danger-wash'
};

const BTN_SIZE: Record<BtnSize, string> = {
  md: 'px-5 py-3',
  sm: 'px-3 py-1.5 text-[0.875rem]',
  wide: 'w-full px-5 py-[15px] text-[1.0625rem]'
};

/** Botão do painel. O espaço entre ícone e texto é de 8px, a não ser que a tela peça outro (`gap-1.5`). */
export function btn(tone: BtnTone, size: BtnSize = 'md', gap = 'gap-2'): string {
  return `${BTN_BASE} ${gap} ${BTN_SIZE[size]} ${BTN_TONE[tone]}`;
}

/** Contorno do foco por teclado que vence o `:focus-visible` global (3px, cor do texto de destaque). */
export const FOCUS_RING = 'focus-visible:outline-2! focus-visible:outline-accent!';

/** Rótulo pequeno em maiúsculas que fica acima dos títulos. */
export const EYEBROW = 'text-muted font-mono text-[0.75rem] font-medium tracking-[0.06em] uppercase';

/** A coluna central de uma tela do painel. */
export const PAGE = 'flex flex-col gap-6 w-full max-w-[1360px] mx-auto pt-3 px-[clamp(16px,3vw,32px)] pb-6';

/** Cartão: o espaço entre os blocos (`gap-*`) vem de quem usa. */
export const CARD = 'flex flex-col min-w-0 p-5 border border-line rounded-(--radius-card) bg-surface';

/** Dica em letra miúda. */
export const HINT = 'text-muted text-[0.8125rem]';

/** Campo de texto, de data e lista (`<select>`) do painel: borda firme, foco com anel e dica de cor no texto de exemplo. */
export const FORM_INPUT =
  'w-full px-3.5 py-3 border-[1.5px] border-line-strong rounded-(--radius-control) bg-surface-high text-ink transition-[border-color,box-shadow] duration-120 ease-[ease] placeholder:text-muted placeholder:opacity-80 hover:border-muted focus-visible:border-accent-text focus-visible:outline-none! focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent-text)_28%,transparent)]';

/** Texto de um campo (`<span>` dentro do `<label>`). */
export const FORM_LABEL = 'font-[650]';

/** Miniatura de uma arte (a grande é a da gaveta de Aprovações). */
export const ART_THUMB = 'block w-24 h-auto max-h-[170px] object-cover border border-line rounded-[10px] bg-surface-variant';
export const ART_THUMB_LG = 'block w-[min(100%,320px)] h-auto max-h-[420px] object-cover border border-line rounded-[10px] bg-surface-variant';

/** Pílula de estado. A cor (fundo e texto) vem de quem usa. */
export const CHIP = 'inline-flex flex-none items-center gap-1.5 px-2.5 py-[3px] rounded-full font-mono text-[0.6875rem] font-medium tracking-[0.04em] uppercase whitespace-nowrap';

/** Campo de formulário das telas Funil e Pedidos: rótulo, controle, dica e erro em coluna. */
export const FIELD = 'flex flex-col gap-1.5 min-w-0';
export const LABEL = 'p-0 text-[0.8125rem] font-semibold';
export const FIELD_INPUT =
  'w-full px-3 py-2.5 border border-line rounded-(--radius-control) bg-surface-high text-ink text-[0.9375rem] aria-invalid:border-danger disabled:opacity-60 focus-visible:outline-2! focus-visible:outline-accent!';

/** Opções em pílula (o rádio fica por cima, invisível, e a pílula do lado mostra o estado). */
export const SEG = 'flex flex-wrap gap-1.5';
export const SEG_OPT = 'relative';
export const SEG_INPUT = 'peer absolute inset-0 opacity-0 cursor-pointer';
export const SEG_PILL =
  'inline-block px-3.5 py-1.5 border border-line rounded-full bg-surface-high text-[0.8125rem] font-medium peer-checked:border-accent peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent';
