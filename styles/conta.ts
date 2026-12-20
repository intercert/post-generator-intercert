import { cn } from '@/lib/utils';

// Utilitários repetidos nas telas Posts, Público, Calendário, Marca e Instagram.
// As classes ficam escritas por inteiro para o Tailwind encontrar cada uma.

const BTN_BASE =
  'inline-flex items-center justify-center gap-2 px-5 py-3 border-[1.5px] rounded-full font-semibold no-underline cursor-pointer transition-[background-color,border-color,transform] duration-120 active:not-aria-disabled:[transform:translateY(1px)] disabled:opacity-50 disabled:cursor-not-allowed';

const BTN_KIND = {
  primary: 'border-transparent bg-accent text-on-accent hover:bg-accent-hover aria-disabled:not-disabled:cursor-progress aria-disabled:not-disabled:opacity-75',
  quiet: 'border-line-strong bg-transparent text-ink hover:border-accent-text aria-disabled:opacity-50 aria-disabled:cursor-not-allowed',
  danger: 'border-danger bg-transparent text-danger hover:border-danger hover:bg-danger-wash aria-disabled:opacity-50 aria-disabled:cursor-not-allowed',
  onBrand: 'border-transparent bg-background text-brand-text hover:bg-[color-mix(in_srgb,var(--bg)_88%,var(--brand))]'
} as const;

/** Botão do sistema: `btn('primary')`, `btn('quiet', 'px-3 py-1.5 text-[0.875rem]')`. O que vier depois vence o que já estava. */
export function btn(kind: keyof typeof BTN_KIND, ...extra: Parameters<typeof cn>) {
  return cn(BTN_BASE, BTN_KIND[kind], ...extra);
}

/** Botão pequeno (padding e fonte menores). */
export const BTN_SMALL = 'px-3 py-1.5 text-[0.875rem]';

/** Campo de texto, seleção e área de texto. */
export const INPUT =
  'w-full px-3.5 py-3 border-[1.5px] border-line-strong rounded-(--radius-control) bg-surface-high text-ink transition-[border-color,box-shadow] duration-120 hover:border-muted focus-visible:border-accent-text focus-visible:outline-none! focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent-text)_28%,transparent)] placeholder:text-muted placeholder:opacity-80';

/** Texto de apoio abaixo de um campo ou bloco. */
export const HINT = 'mt-2.5 text-[0.875rem] text-muted';

/** Mensagem de erro. */
export const ERROR = 'px-3.5 py-3 border-l-4 border-danger rounded-[4px] bg-danger-wash text-danger font-semibold';

/** Aviso de sucesso. */
export const NOTICE_OK = 'mb-5 px-4 py-3 rounded-lg bg-ok-wash text-ok font-[650]';

/** Cartão. */
export const CARD = 'min-w-0 p-6 border border-line rounded-(--radius-card) bg-surface';

/** Sobretítulo pequeno, em fonte numérica. */
export const EYEBROW = 'mb-1.5 text-accent-text font-mono text-[0.75rem] font-medium tracking-[0.08em] uppercase';

/** Texto de apresentação sob o título. */
export const LEAD = 'mt-2 max-w-[56ch] text-muted';

/** Título da página (h1 do cabeçalho). */
export const MASTHEAD_H1 =
  'text-[length:clamp(1.75rem,1.2rem+2vw,2.5rem)] font-semibold leading-[1.08] tracking-[-0.02em] text-balance';

/** Cabeçalho da página (espaço abaixo). */
export const MASTHEAD = 'mb-[clamp(24px,4vw,40px)]';

/** Corpo de uma tela comum. */
export const SHELL = 'w-full max-w-[1240px] mx-auto p-[clamp(16px,4vw,40px)]';

/** Página de números (Posts, Público). */
export const PAGE = 'flex flex-col gap-6 w-full max-w-[1360px] mx-auto pt-3 pb-6 px-[clamp(16px,3vw,32px)]';

/** Nota discreta. */
export const NOTE = 'text-muted text-[0.8125rem]';

/** Texto "sem números". */
export const NO_DATA = 'text-muted font-sans text-[0.8125rem] font-normal';

/** Aviso tracejado de lista vazia. */
export const EMPTY_NOTE = 'p-7 border border-dashed border-line-strong rounded-(--radius-card) text-muted text-center';

/** Cabeçalho de um cartão de números. */
export const CARD_HEAD = 'flex flex-wrap items-start justify-between gap-x-4 gap-y-2';

/** Sobretítulo dos cartões de números. */
export const PN_EYEBROW = 'text-muted font-mono text-[0.75rem] font-medium tracking-[0.06em] uppercase';

/** Rótulo de um campo. */
export const LABEL = 'block mb-1.5 font-[650]';

/** Explicação entre o rótulo e o campo. */
export const FIELD_HINT = '-mt-1 mb-2 text-[0.875rem] text-muted';

/** Coluna de campos de um formulário. */
export const FIELDS = 'flex flex-col gap-5';

/** Linha de botões. */
export const ACTIONS = 'flex flex-wrap gap-2 mt-3';
/** Botão dentro de uma linha de botões: divide a linha. */
export const ACTION_BTN = 'flex-[1_1_160px]';

/** Pergunta de um bloco do formulário (h2, legend ou label grande). */
export const Q = 'block mb-3 text-[1.125rem] font-bold leading-[1.25] tracking-[-0.01em]';

/** Botão de ferramenta no alto da página (Calendário, Marca): mais alto e mais estreito. */
export const CAL_TOOL = 'min-h-11 px-[18px] text-[0.875rem]';
/** O botão de ferramenta "quieto" tem borda fina, fundo de cartão e a borda não muda no hover. */
export const CAL_TOOL_QUIET = 'border border-line-strong bg-surface text-ink hover:border-line-strong';

// Escolha em pílula: um input de rádio invisível cobre o rótulo e a "face" muda de cor ao lado dele.
/** O rótulo que envolve o rádio. */
export const PICK = 'group/pick relative block';
/** O input de rádio invisível. */
export const PICK_INPUT = 'peer absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0';
/** A face visível ao lado do input. */
export const FACE =
  'block border-[1.5px] border-line bg-surface transition-[border-color,background-color] duration-120 group-hover/pick:border-line-strong peer-checked:border-accent-text peer-checked:bg-accent-wash peer-checked:shadow-[inset_0_0_0_1px_var(--accent-text)] peer-focus-visible:outline-3 peer-focus-visible:outline-solid peer-focus-visible:outline-accent-text peer-focus-visible:outline-offset-2 peer-disabled:opacity-50 peer-disabled:cursor-not-allowed';
/** Face em formato de pílula. */
export const FACE_PILL = 'px-4 py-2 rounded-[999px] font-semibold';

/** Campo menor (junto a um rótulo, em linha). Use com `cn(INPUT, INPUT_SMALL)`. */
export const INPUT_SMALL = 'w-auto px-2.5 py-1.5 text-[0.875rem]';
/** Campo de data. */
export const INPUT_DATE = 'max-w-[13rem]';

// Botões no rodapé de uma janela: no celular dividem a linha, e o principal sobe e ocupa a linha toda.
export const MODAL_BTN =
  '[@media(max-width:639px)]:flex-[1_1_auto] [@media(max-width:639px)]:px-2 [@media(max-width:639px)]:py-2.5 [@media(max-width:639px)]:text-[0.9375rem]';
export const MODAL_BTN_PRIMARY =
  '[@media(max-width:639px)]:flex-[1_1_100%] [@media(max-width:639px)]:px-2 [@media(max-width:639px)]:py-2.5 [@media(max-width:639px)]:text-[0.9375rem] [@media(max-width:639px)]:order-[-1]';
