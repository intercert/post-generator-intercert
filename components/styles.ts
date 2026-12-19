import { cn } from '@/lib/utils';

/**
 * Utilitários do Tailwind que o shell (barra, dock, modal) e os blocos compartilhados repetem.
 * Cada constante guarda as classes inteiras, escritas por extenso, para o Tailwind achar todas no código.
 * Substituem o antigo CSS escrito à mão de `.btn`, `.input`, `.hint`, `.modal` etc. (as cores vêm dos tokens do tema).
 */

/* ---------- Botões (era .btn, .btn-primary, .btn-quiet, .btn-ok, .btn-small) ---------- */

export const BTN =
  'inline-flex items-center justify-center gap-2 px-5 py-3 border-[1.5px] border-transparent rounded-full font-semibold no-underline cursor-pointer [transition:background-color_120ms,border-color_120ms,transform_120ms] [&:active:not([aria-disabled=true])]:translate-y-px disabled:cursor-not-allowed disabled:opacity-50';
export const BTN_PRIMARY = 'bg-accent text-on-accent hover:bg-accent-hover aria-disabled:cursor-progress aria-disabled:opacity-75';
export const BTN_QUIET =
  'border-line-strong bg-transparent text-ink hover:border-accent-text aria-disabled:cursor-not-allowed aria-disabled:opacity-50';
export const BTN_OK = 'border-ok bg-ok-wash text-ok';
export const BTN_SMALL = 'px-3 py-1.5 text-[0.875rem]';

/** Botões prontos: primário, discreto e discreto pequeno (o mais usado nos avisos e nos blocos). */
export const BTN_PRIMARY_FULL = cn(BTN, BTN_PRIMARY);
export const BTN_QUIET_FULL = cn(BTN, BTN_QUIET);
export const BTN_PRIMARY_SM = cn(BTN, BTN_PRIMARY, BTN_SMALL);
export const BTN_QUIET_SM = cn(BTN, BTN_QUIET, BTN_SMALL);

/* ---------- Campos (era .input, .textarea, .label, .hint, .counter, .caption-head) ---------- */

export const INPUT =
  'w-full px-3.5 py-3 border-[1.5px] border-line-strong rounded-(--radius-control) bg-surface-high text-ink [transition:border-color_120ms,box-shadow_120ms] hover:border-muted focus-visible:border-accent-text focus-visible:outline-none! focus-visible:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent-text)_28%,transparent)] placeholder:text-muted placeholder:opacity-80';
export const TEXTAREA = 'min-h-36 resize-y leading-normal';
export const TEXTAREA_SHORT = 'min-h-20';
export const LABEL = 'font-[650]';
export const HINT = 'mt-2.5 text-[0.875rem] text-muted';
export const COUNTER = 'text-[0.875rem] text-muted tabular-nums';
export const CAPTION_HEAD = 'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2';

/* ---------- Janela modal (era .modal e filhos) ---------- */

export const MODAL =
  'm-auto p-0 border-0 w-[min(760px,calc(100vw_-_24px))] max-h-[calc(100vh_-_24px)] rounded-2xl bg-surface text-ink shadow-[0_24px_80px_rgba(11,19,43,0.35)] backdrop:bg-[rgba(11,19,43,0.55)] motion-safe:open:animate-[modal-in_180ms_ease-out] motion-safe:open:backdrop:animate-[modal-fade_180ms_ease-out] [@media(max-width:639px)]:w-screen [@media(max-width:639px)]:max-w-none [@media(max-width:639px)]:max-h-[92vh] [@media(max-width:639px)]:mt-auto [@media(max-width:639px)]:mx-0 [@media(max-width:639px)]:mb-0 [@media(max-width:639px)]:rounded-t-[18px] [@media(max-width:639px)]:rounded-b-none';
export const MODAL_FORM = 'flex flex-col max-h-[calc(100vh_-_24px)] [@media(max-width:639px)]:max-h-[92vh]';
export const MODAL_HEAD = 'px-6 pt-[22px] pb-3.5 border-b border-line [@media(max-width:639px)]:px-[18px]';
export const MODAL_TITLE = 'text-[1.375rem] font-extrabold tracking-[-0.015em]';
export const MODAL_BODY = 'flex flex-1 flex-col gap-7 px-6 py-5 overflow-y-auto [@media(max-width:639px)]:px-[18px]';
export const MODAL_FOOT =
  'flex flex-wrap justify-end gap-2 px-6 py-3.5 border-t border-line rounded-b-2xl bg-canvas [@media(max-width:639px)]:px-[18px] [@media(max-width:639px)]:pb-[calc(14px_+_env(safe-area-inset-bottom))] [@media(max-width:639px)]:rounded-none';
export const MODAL_SECTION_TITLE = 'mb-3 text-[1.0625rem] font-bold';
/** Botão do rodapé da janela no celular: divide a linha com os outros e o primário vai para a primeira linha. */
export const MODAL_FOOT_BTN =
  '[@media(max-width:639px)]:grow [@media(max-width:639px)]:px-2 [@media(max-width:639px)]:py-2.5 [@media(max-width:639px)]:text-[0.9375rem]';
export const MODAL_FOOT_BTN_PRIMARY = '[@media(max-width:639px)]:basis-full [@media(max-width:639px)]:-order-1';
