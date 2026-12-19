import { cn } from '@/lib/utils';

/**
 * Utilitários do Tailwind da tela de criar post (substituem o antigo app/criar-post.css, classes `cp-*`).
 * Só tokens do tema (app/globals.css), então vale nos dois temas. Classes escritas por extenso para o Tailwind achar todas.
 */

/* ---------- Cartão ---------- */

export const CP_CARD = 'min-w-0 p-6 border border-line rounded-(--radius-card) bg-surface [@media(max-width:599px)]:px-4 [@media(max-width:599px)]:py-5';

/* ---------- Texto ---------- */

export const CP_MONO_LABEL = 'block text-muted font-mono text-[0.75rem] font-medium leading-4 tracking-[0.05em] uppercase';
/** Título de cartão. O `!` na família é porque `h1, h2` do globals.css (fora de camada) trocaria a fonte. */
export const CP_TITLE = 'font-sans! text-[1.125rem] font-semibold tracking-[0] leading-[1.35]';
export const CP_SUB = 'mt-1 text-muted text-[0.8125rem] leading-[1.15rem]';
const HINT_TEXT = 'text-muted text-[0.8125rem] leading-[1.15rem] [&_a]:text-accent-text [&_a]:font-semibold';
export const CP_HINT = `mt-2 ${HINT_TEXT}`;
/** Dica sem a margem de cima (dentro da coluna da arte, do aviso de falha e do bloco de cópia). */
export const CP_HINT_FLUSH = HINT_TEXT;
export const CP_OPTIONAL = 'text-muted font-normal';

/* ---------- Formulário ---------- */

export const CP_FIELD = 'min-w-0';
export const CP_LABEL = 'block mb-2 text-ink text-[0.8125rem] font-medium leading-[1.15rem]';
export const CP_INPUT =
  'block w-full px-4 py-3.5 border border-line rounded-(--radius-control) bg-surface-high text-ink text-[0.875rem] leading-5 [transition:border-color_120ms,box-shadow_120ms] hover:border-line-strong focus-visible:border-accent focus-visible:outline-none! focus-visible:shadow-[0_0_0_1px_var(--accent)] placeholder:text-muted placeholder:opacity-85';
export const CP_TEXTAREA = 'min-h-[7.5rem] resize-y';
export const CP_SUGGEST = 'flex flex-wrap items-center gap-1.5 mt-2.5';
export const CP_SUGGEST_LABEL = 'mr-0.5 text-muted font-mono text-[0.6875rem] tracking-[0.05em] uppercase';
export const CP_CHIP =
  'px-2.5 py-[3px] border border-line rounded-full bg-transparent text-muted text-[0.75rem] leading-[1.1rem] cursor-pointer [transition:border-color_120ms,background-color_120ms,color_120ms] hover:border-line-strong hover:text-ink aria-pressed:border-accent aria-pressed:bg-accent-wash aria-pressed:text-accent-text';

/** O dia do calendário que abriu a tela (os links dentro dele ganham a cor de destaque). */
export const CP_DAY = 'flex flex-col gap-1 px-4 py-3.5 border border-line rounded-(--radius-control) bg-surface-high text-[0.875rem] [&_a]:text-accent-text [&_a]:font-semibold';
export const CP_DAY_HEAD = 'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1';

/* ---------- Controle segmentado (o rádio nativo fica transparente por cima do rótulo) ---------- */

export const CP_SEG =
  'group/seg grid grid-cols-[repeat(var(--n),minmax(0,1fr))] gap-1 p-1 border border-line rounded-full bg-surface-high data-[wrap=true]:flex data-[wrap=true]:flex-wrap';
export const CP_SEG_OPT = 'group/opt relative block min-w-0 group-data-[wrap=true]/seg:flex-auto';
export const CP_SEG_INPUT = 'peer absolute inset-0 w-full h-full m-0 opacity-0 cursor-pointer disabled:cursor-not-allowed';
export const CP_SEG_FACE =
  'flex flex-wrap items-center justify-center gap-x-1.5 h-full px-2.5 py-2 rounded-full text-muted text-[0.8125rem] font-medium leading-[1.15rem] text-center [transition:background-color_120ms,color_120ms] group-hover/opt:peer-[:enabled:not(:checked)]:text-ink group-data-[tone=primary]/seg:peer-checked:bg-accent group-data-[tone=primary]/seg:peer-checked:text-on-accent group-data-[tone=quiet]/seg:peer-checked:bg-surface-variant group-data-[tone=quiet]/seg:peer-checked:text-ink peer-disabled:opacity-45 peer-focus-visible:outline-3 peer-focus-visible:outline-accent-text peer-focus-visible:outline-offset-2';
export const CP_SEG_NOTE = 'text-[0.6875rem] font-normal opacity-85';

/* ---------- Mais opções (details) ---------- */

export const CP_MORE = 'group/more border border-line rounded-(--radius-control)';
export const CP_MORE_SUMMARY =
  'relative flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-3 pr-10 pl-4 text-ink text-[0.8125rem] font-medium cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-surface-high hover:rounded-(--radius-control) after:content-[\'\'] after:absolute after:top-1/2 after:right-[18px] after:w-[7px] after:h-[7px] after:border-r-[1.5px] after:border-b-[1.5px] after:border-muted after:[transform:translateY(-70%)_rotate(45deg)] after:[transition:transform_150ms] group-open/more:after:[transform:translateY(-30%)_rotate(225deg)]';
export const CP_MORE_HINT = 'text-muted font-normal';
export const CP_MORE_BODY = 'flex flex-col gap-5 px-4 pt-1 pb-[18px]';

/* ---------- Botões ---------- */

export const CP_BTN =
  'inline-flex items-center justify-center gap-2 px-6 py-3 border border-transparent rounded-full text-[0.875rem] font-medium leading-5 no-underline cursor-pointer [transition:background-color_120ms,border-color_120ms,opacity_120ms,transform_120ms] [&:active:not(:disabled,[aria-disabled=true])]:translate-y-px disabled:cursor-not-allowed disabled:opacity-50';
export const CP_BTN_PRIMARY = 'bg-accent text-on-accent hover:not-disabled:opacity-90';
export const CP_BTN_SCHED = 'bg-sched text-(color:--on-sched) hover:not-disabled:opacity-90';
export const CP_BTN_DANGER = 'border-danger bg-transparent text-danger hover:not-disabled:bg-danger-wash';
export const CP_BTN_GHOST = 'border-line bg-transparent text-ink hover:not-disabled:border-accent';
export const CP_BTN_GHOST_OK = 'border-ok bg-ok-wash text-ok';
export const CP_BTN_SM = 'px-3 py-[5px] text-[0.8125rem] leading-[1.15rem]';
/** Os botões da tela, já completos. */
export const CP_BTN_PRIMARY_FULL = cn(CP_BTN, CP_BTN_PRIMARY);
export const CP_BTN_SCHED_FULL = cn(CP_BTN, CP_BTN_SCHED);
export const CP_BTN_DANGER_FULL = cn(CP_BTN, CP_BTN_DANGER);
export const CP_BTN_GHOST_FULL = cn(CP_BTN, CP_BTN_GHOST);
export const CP_BTN_GHOST_OK_FULL = cn(CP_BTN, CP_BTN_GHOST, CP_BTN_GHOST_OK);
export const CP_BTN_GHOST_SM = cn(CP_BTN, CP_BTN_GHOST, CP_BTN_SM);
export const CP_BTN_GHOST_OK_SM = cn(CP_BTN, CP_BTN_GHOST, CP_BTN_GHOST_OK, CP_BTN_SM);
/** "Gerar post": largo, em cinza, com a faísca azul. */
export const CP_BTN_GENERATE = cn(
  CP_BTN,
  'w-full border-line bg-surface-high text-ink hover:border-accent aria-disabled:cursor-progress aria-disabled:opacity-80 [&_svg]:text-accent-text'
);
export const CP_ROW = 'flex flex-wrap gap-2';
export const CP_GENERATE_NOTE = 'text-muted font-mono text-[0.75rem] text-center tabular-nums';

/* ---------- Avisos ---------- */

export const CP_NOTE =
  'px-4 py-3 border-l-[3px] border-accent rounded-(--radius-control) bg-accent-wash text-ink text-[0.875rem] leading-5 [&_a]:text-accent-text [&_a]:font-semibold';
export const CP_NOTE_OK = cn(CP_NOTE, 'border-ok bg-ok-wash text-ok font-medium');
export const CP_NOTE_SCHED = cn(CP_NOTE, 'border-sched bg-sched-wash text-sched-text font-medium');
export const CP_ERROR = 'px-4 py-3 border-l-[3px] border-danger rounded-(--radius-control) bg-danger-wash text-danger text-[0.875rem] font-medium leading-5';

/* ---------- Prévia: arte e legenda ---------- */

export const CP_PREVIEW =
  '[--cp-art-h:460px] grid grid-cols-[minmax(0,min(50%,calc(var(--cp-art-h)_*_var(--w)_/_var(--h))))_minmax(0,1fr)] gap-6 items-stretch [@media(max-width:719px)]:grid-cols-[minmax(0,1fr)] [@media(max-width:719px)]:gap-5';
export const CP_ART_COL =
  'flex flex-col gap-2 min-w-0 [@media(max-width:719px)]:w-[min(100%,calc(var(--cp-art-h)_*_var(--w)_/_var(--h)))] [@media(max-width:719px)]:mx-auto';
export const CP_ART =
  'relative w-full aspect-[var(--w)/var(--h)] overflow-hidden border border-line rounded-2xl bg-surface-high @container data-[state=empty]:border-dashed data-[state=empty]:border-line-strong';
export const CP_ART_EMPTY = 'absolute inset-0 flex flex-col items-center justify-center gap-[4cqw] p-[10cqw] text-muted text-center';
export const CP_ART_EMPTY_STRONG = 'text-ink font-mono text-[length:clamp(0.875rem,6cqw,1.5rem)] font-medium tabular-nums';
export const CP_ART_EMPTY_TEXT = 'max-w-[26ch] text-[length:clamp(0.75rem,4cqw,0.9375rem)] leading-[1.4]';
export const CP_ART_LOADING =
  "absolute inset-0 grid content-center justify-items-center gap-3.5 p-[8cqw] overflow-hidden bg-surface-high text-[length:clamp(0.8125rem,4.5cqw,1rem)] font-medium text-center before:content-[''] before:absolute before:inset-0 before:bg-[linear-gradient(100deg,transparent_20%,var(--accent-wash)_50%,transparent_80%)] before:bg-size-[200%_100%] before:bg-position-[100%_0] motion-safe:before:animate-[cp-shimmer_1.4s_linear_infinite]";
export const CP_STEPS = 'relative flex gap-2 text-[0.8125em]';
export const CP_STEP =
  'px-3 py-0.5 border border-line rounded-full bg-surface text-muted data-[state=now]:border-accent data-[state=now]:bg-accent-wash data-[state=now]:text-accent-text data-[state=done]:border-ok data-[state=done]:bg-ok-wash data-[state=done]:text-ok';
export const CP_ART_SIZE = 'text-muted font-mono text-[0.6875rem] tabular-nums';

/* Legenda */
export const CP_CAPTION = 'flex flex-col gap-3.5 min-w-0';
export const CP_CAPTION_HEAD = 'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1';
export const CP_COUNTER = 'text-muted font-mono text-[0.75rem] font-medium tabular-nums data-[over=true]:text-danger data-[over=true]:font-semibold';
export const CP_CAPTION_VIEW =
  'block w-[calc(100%_+_16px)] -m-2 p-2 border border-transparent rounded-(--radius-control) bg-none text-ink text-[0.9375rem] leading-[1.4rem] text-left whitespace-pre-wrap wrap-anywhere cursor-text [transition:background-color_120ms,border-color_120ms] min-[720px]:max-h-[28rem] min-[720px]:overflow-auto hover:border-line hover:bg-surface-high';
export const CP_CAPTION_EMPTY = 'text-muted text-[0.875rem] leading-[1.3rem]';
export const CP_CAPTION_EDIT = 'min-h-[14rem] resize-y leading-[1.5]';
export const CP_CAPTION_FOOT = 'flex flex-col gap-1.5 mt-auto pt-3 border-t border-line';
export const CP_CONFIRM = 'text-ok text-[0.75rem] font-medium';
export const CP_WRITTEN = 'flex items-start gap-2 text-muted text-[0.8125rem] leading-[1.15rem] [&_svg]:flex-none [&_svg]:mt-px [&_svg]:text-accent-text';
export const CP_SKEL = 'flex flex-col gap-2.5';
export const CP_SKEL_LINE = 'block h-3 rounded-md bg-surface-variant motion-safe:animate-[cp-pulse_1.6s_ease-in-out_infinite]';

/* ---------- Publicar ---------- */

export const CP_PUBLISH = 'flex flex-col gap-5';
export const CP_PUBLISH_HEAD = 'flex flex-wrap items-start justify-between gap-x-4 gap-y-2';
export const CP_STATUS =
  'px-3 py-[3px] border border-line rounded-full bg-surface-high text-ok text-[0.75rem] font-medium leading-4 tracking-[0.01em] data-[tone=sched]:text-sched-text data-[tone=bad]:text-danger';
export const CP_PUBLISH_ACTIONS =
  'flex flex-wrap items-center justify-between gap-4 [@media(max-width:599px)]:flex-col [@media(max-width:599px)]:items-stretch';
export const CP_SCHEDULE = 'flex flex-wrap items-center gap-3 [@media(max-width:599px)]:flex-col [@media(max-width:599px)]:items-stretch';
export const CP_DATETIME =
  'inline-flex items-center gap-2 px-4 py-2.5 border border-line rounded-full bg-surface-high text-muted cursor-text [transition:border-color_120ms] hover:not-focus-within:border-line-strong focus-within:border-accent [@media(max-width:599px)]:justify-start';
export const CP_DATETIME_INPUT =
  'min-w-0 p-0 border-0 bg-transparent text-ink font-mono text-[0.875rem] tabular-nums outline-none! [&::-webkit-calendar-picker-indicator]:cursor-pointer [@media(max-width:599px)]:flex-1';
export const CP_FULL_ON_PHONE = '[@media(max-width:599px)]:w-full';

/* ---------- Falha da imagem ---------- */

export const CP_FAILURE = 'flex flex-col gap-3.5 border-danger';
export const CP_FAILURE_TITLE = 'text-[0.9375rem]';
export const CP_FAILURE_LIST = 'pl-5 text-[0.875rem] list-disc';

/* ---------- Prompts para outra IA (recolhido) ---------- */

export const CP_REUSE = 'group/reuse';
export const CP_REUSE_SUMMARY =
  "relative flex flex-col gap-0.5 pr-8 cursor-pointer list-none [&::-webkit-details-marker]:hidden after:content-[''] after:absolute after:top-1/2 after:right-1.5 after:w-2 after:h-2 after:border-r-[1.5px] after:border-b-[1.5px] after:border-muted after:[transform:translateY(-70%)_rotate(45deg)] after:[transition:transform_150ms] group-open/reuse:after:[transform:translateY(-30%)_rotate(225deg)]";
export const CP_REUSE_BODY = 'flex flex-col gap-5 mt-5 pt-5 border-t border-line';

/* ---------- Revisão da marca ---------- */

export const CP_REVIEW = 'flex flex-col gap-4';
export const CP_REVIEW_HEAD = 'flex items-start justify-between gap-3';
export const CP_REVIEW_VERDICT =
  'flex-none px-3 py-1 rounded-full bg-surface-variant text-ink font-mono text-[0.75rem] font-medium tracking-[0.04em] uppercase data-[verdict=ok]:bg-ok-wash data-[verdict=ok]:text-ok data-[verdict=ajustar]:bg-warn-wash data-[verdict=ajustar]:text-warn-text data-[verdict=revisar]:bg-danger-wash data-[verdict=revisar]:text-danger';
export const CP_REVIEW_SUMMARY = 'flex flex-col gap-1';
export const CP_REVIEW_HEADLINE = 'text-ink font-medium';
export const CP_REVIEW_COUNTS = 'text-muted font-mono text-[0.75rem]';
export const CP_REVIEW_LIST = 'flex flex-col gap-3';
export const CP_REVIEW_POINT =
  'group/point flex flex-col items-start gap-2 px-4 py-3 border-l-[3px] border-line-strong rounded-(--radius-control) bg-surface-variant wrap-anywhere data-[severity=grave]:border-danger data-[severity=atencao]:border-warn data-[severity=info]:border-accent';
export const CP_REVIEW_META = 'flex flex-wrap items-center gap-2';
export const CP_REVIEW_SEV =
  'px-2 py-0.5 rounded-full bg-surface text-ink text-[0.75rem] font-medium group-data-[severity=grave]/point:text-danger group-data-[severity=atencao]/point:text-warn-text';
export const CP_REVIEW_QUOTE = 'text-ink italic';
export const CP_REVIEW_LINE = 'text-ink text-[0.875rem] leading-5';
export const CP_REVIEW_APPLIED = 'text-ok text-[0.875rem] font-medium leading-5';
export const CP_REVIEW_FOOT = 'flex flex-wrap items-center gap-3';
