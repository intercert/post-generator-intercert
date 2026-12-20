// Utilitários que se repetem nas telas de números (Visão geral, Clientes, Relatórios, Stories, Equipe e Custos).
// As classes ficam escritas por inteiro para o Tailwind encontrar cada uma; nada aqui é montado em texto.
// Onde o valor passa para um `Card` (que já traz padding e gap próprios), o `!` garante que o daqui vença.

// ---------- Botões e campos do sistema ----------

const BTN_BASE =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border-[1.5px] font-semibold no-underline [transition:background-color_120ms,border-color_120ms,transform_120ms] active:[transform:translateY(1px)] disabled:cursor-not-allowed disabled:opacity-50';
const BTN_PAD = 'px-5 py-3';
const BTN_PAD_SM = 'px-3 py-1.5 text-[0.875rem]';
const BTN_PRIMARY_COLOR = 'border-transparent bg-accent text-on-accent hover:bg-accent-hover';
const BTN_QUIET_COLOR = 'border-line-strong bg-transparent text-ink hover:border-accent-text';

export const BTN_PRIMARY = `${BTN_BASE} ${BTN_PAD} ${BTN_PRIMARY_COLOR}`;
export const BTN_QUIET = `${BTN_BASE} ${BTN_PAD} ${BTN_QUIET_COLOR}`;
export const BTN_PRIMARY_SM = `${BTN_BASE} ${BTN_PAD_SM} ${BTN_PRIMARY_COLOR}`;
export const BTN_QUIET_SM = `${BTN_BASE} ${BTN_PAD_SM} ${BTN_QUIET_COLOR}`;
/** Botão discreto de ação perigosa (o texto vira vermelho). */
export const BTN_QUIET_DANGER = `${BTN_BASE} ${BTN_PAD} border-line-strong bg-transparent text-danger hover:border-accent-text`;
/** "Ver detalhes" do cartão de agente: discreto, colado embaixo e à esquerda. */
export const BTN_QUIET_OPEN = `${BTN_BASE} mt-auto self-start px-4 py-2 text-[0.875rem] ${BTN_QUIET_COLOR}`;

/** Campo de texto, seleção e área de texto (`.input`). O `!` do foco vence o contorno global de `:focus-visible`. */
export const INPUT =
  'w-full rounded-(--radius-control) border-[1.5px] border-line-strong bg-surface-high px-3.5 py-3 text-ink [transition:border-color_120ms,box-shadow_120ms] placeholder:text-muted placeholder:opacity-80 hover:border-muted focus-visible:border-accent-text focus-visible:outline-none! focus-visible:[box-shadow:0_0_0_3px_color-mix(in_srgb,var(--accent-text)_28%,transparent)]';
export const LABEL = 'font-[650]';
/** Erro de formulário ou de tela (`.error`). */
export const ERROR_BOX = 'rounded-[4px] border-l-4 border-l-danger bg-danger-wash px-3.5 py-3 font-semibold text-danger';
/** Aviso de "salvo" (`.confirm`). */
export const CONFIRM = 'inline-flex items-center gap-2 self-start rounded-full bg-ok-wash px-3 py-1 text-[0.875rem] font-[650] text-ok';
/** Aviso de sucesso em bloco (`.notice-ok`). */
export const NOTICE_OK = 'mb-5 rounded-lg bg-ok-wash px-4 py-3 font-[650] text-ok';

// ---------- Página, barra de período e grade ----------

export const PN_PAGE = 'mx-auto flex w-full max-w-[1360px] flex-col gap-6 px-[clamp(16px,3vw,32px)] pt-3 pb-6';
/** A página com a gaveta aberta: encolhe e cola à esquerda (margem direita seria ignorada). */
export const PN_WITH_DRAWER = 'min-[1100px]:ml-0 min-[1100px]:w-[calc(100%-380px)]';
export const PN_BAR = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-3 max-[899px]:max-w-full max-[899px]:min-w-0';
export const PN_BAR_START = 'flex flex-wrap items-center gap-x-4 gap-y-3 max-[899px]:w-full max-[899px]:max-w-full max-[899px]:min-w-0';
export const PN_TABS =
  'inline-flex items-center gap-1 rounded-full border border-line bg-surface p-1 max-[899px]:max-w-full max-[899px]:overflow-x-auto max-[899px]:[scrollbar-width:none] max-[899px]:[&::-webkit-scrollbar]:hidden';
export const PN_TAB =
  'inline-flex cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-4 py-1 text-[0.8125rem] font-medium text-muted [transition:background-color_220ms_cubic-bezier(0.2,0,0,1),color_220ms_cubic-bezier(0.2,0,0,1)] hover:text-ink aria-selected:bg-accent aria-selected:text-on-accent max-[899px]:min-h-11 max-[899px]:flex-none max-[899px]:py-0 max-[899px]:whitespace-nowrap';
export const PN_NOTE = 'text-[0.8125rem] text-muted';
/** Link redondo "Ir para Posts". */
export const PN_GHOST =
  'inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[0.75rem] font-medium text-muted no-underline [transition:color_120ms_ease-out] hover:text-ink max-[899px]:min-h-11 max-[899px]:px-4 max-[899px]:py-0';
/** O `kbd` tem estilo global sem camada: o `!` desfaz padding, borda e fundo dele. */
export const PN_GHOST_KBD = 'bg-transparent! p-0! border-0! tracking-[0.06em] uppercase max-[899px]:hidden!';
export const PN_LINK = 'inline-flex items-center gap-1 text-[0.8125rem] font-medium text-accent-text no-underline hover:underline max-[639px]:min-h-11';
export const PN_EYEBROW = 'font-mono text-[0.75rem] font-medium tracking-[0.06em] text-muted uppercase';

/** Grade de 12 colunas; cada filho escolhe o seu `SPAN_*`. */
export const PN_GRID = 'grid grid-cols-12 items-stretch gap-4';
export const SPAN_3 = 'col-span-6 min-[1000px]:col-span-3';
export const SPAN_4 = 'col-span-12 min-[640px]:col-span-6 min-[1000px]:col-span-4';
export const SPAN_6 = 'col-span-12 min-[1000px]:col-span-6';
export const SPAN_8 = 'col-span-12 min-[1000px]:col-span-8';
export const SPAN_12 = 'col-span-12';
export const ROW_2 = 'min-[1000px]:row-span-2';
/** Grade de cartões de cliente e de agente. */
export const CARD_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4';

// ---------- Cartões e números ----------

/** O que todo cartão do painel tem, sem a cor da borda, o espaço interno e o gap (cada uso escolhe). */
export const PN_CARD_BASE = 'relative flex min-w-0 flex-col overflow-hidden rounded-(--radius-card) border bg-surface';
export const PN_CARD = `${PN_CARD_BASE} border-line gap-5 p-6`;
/** Complementos para o `Card` (os `!` vencem o padding e o gap dele). */
export const PN_KPI = 'justify-between gap-3! p-5!';
export const PN_TILE = 'gap-3! p-4!';
export const PN_STORY = 'gap-3.5! p-3.5!';
export const PN_ONLINE = 'flex-row! flex-wrap items-center justify-between gap-x-6! gap-y-4!';
export const PN_CARD_HEAD = 'flex flex-wrap items-start justify-between gap-x-4 gap-y-2';
export const PN_CARD_TITLE = 'flex flex-wrap items-center gap-x-3 gap-y-2';
export const PN_BIG = 'flex items-baseline gap-3';
export const PN_KPI_FOOT = 'flex items-end justify-between gap-3';
const PN_NUM_BASE = 'font-mono font-medium leading-[1.1] tabular-nums';
export const PN_NUM = `${PN_NUM_BASE} text-[2.25rem] tracking-[-0.04em] text-ink`;
export const PN_NUM_MD = `${PN_NUM_BASE} text-[1.5rem] tracking-[-0.02em] text-ink`;
/** Número sem dado: apagado e em itálico. */
export const PN_NUM_NODATA = `${PN_NUM_BASE} text-[2.25rem] tracking-[-0.04em] text-muted italic`;
export const PN_DELTA = 'font-mono text-[0.875rem] font-medium text-muted data-[tone=down]:text-danger data-[tone=up]:text-ok';
export const PN_LEGEND = 'flex items-center gap-4 text-[0.75rem] text-muted';
export const PN_LEGEND_ITEM = 'inline-flex items-center gap-1.5';
export const PN_LEGEND_LINE =
  'inline-block h-0 w-3 rounded-[2px] border-t-2 border-t-brand data-[kind=previous]:border-t data-[kind=previous]:border-dashed data-[kind=previous]:border-t-line-strong';
export const PN_ONLINE_TEXT = 'flex max-w-80 flex-col gap-2';
export const PN_ONLINE_H3 = 'font-display text-[1.375rem] font-semibold tracking-[-0.02em]';
export const PN_ONLINE_P = 'text-[0.8125rem] text-muted';
export const PN_POP = 'text-pop-text';
export const PN_SECTION_HEAD = 'flex items-center justify-between gap-3 max-[639px]:flex-wrap';
/** O `h2` tem família de fonte global sem camada: o `!` mantém a do corpo. */
export const PN_SECTION_H2 = 'font-sans! text-[1.125rem] font-semibold tracking-[-0.01em]';
/** Faixa de cartões de post: 4 colunas, 2 no tablet e 1 no celular. */
export const PN_STRIP = 'grid grid-cols-1 gap-4 min-[560px]:grid-cols-2 min-[1000px]:grid-cols-4';

// ---------- Arte dos posts e stories ----------

const PN_ART_BASE =
  'flex flex-col justify-between gap-3 rounded-2xl bg-(image:--art-1) p-3 text-white data-[tone=2]:bg-(image:--art-2) data-[tone=3]:bg-(image:--art-3) data-[tone=4]:bg-(image:--art-4) data-[tone=5]:bg-(image:--art-5) data-[tone=6]:bg-(image:--art-6)';
export const PN_ART = `${PN_ART_BASE} min-h-36`;
/** A arte dentro do cartão de story: proporção de tela de celular (quadrada no celular). */
export const PN_ART_STORY = `${PN_ART_BASE} min-h-0 aspect-[9/13] max-[639px]:aspect-square`;
export const PN_ART_ROW = 'flex items-center justify-between gap-2';
export const PN_ART_TITLE = 'text-[0.9375rem] leading-[1.25] font-semibold tracking-[-0.01em]';
export const PN_CHIP =
  'inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] font-mono text-[0.75rem] font-medium tracking-[0.04em] whitespace-nowrap data-[kind=best]:bg-pop data-[kind=best]:text-on-pop data-[kind=origem]:bg-[rgba(10,10,11,0.72)] data-[kind=origem]:font-sans data-[kind=origem]:tracking-normal data-[kind=origem]:text-[#f4f4f6] data-[kind=origem]:backdrop-blur-[8px] data-[kind=publicado]:bg-pop data-[kind=publicado]:font-sans data-[kind=publicado]:tracking-normal data-[kind=publicado]:text-on-pop data-[kind=tipo]:bg-[#0a0a0b] data-[kind=tipo]:text-[#f4f4f6] data-[kind=tipo]:uppercase';
export const PN_TILE_FOOT = 'flex items-center justify-between gap-2 text-[0.8125rem] text-muted';
export const PN_TILE_FOOT_STRONG = 'font-mono text-[0.875rem] font-medium text-ink';
export const PN_STORY_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4';
export const PN_STORY_STATS = 'grid grid-cols-3 gap-2';
export const PN_STORY_STAT = 'grid gap-0.5';
export const PN_STORY_DT = 'font-mono text-[0.6875rem] tracking-[0.06em] text-muted uppercase';
export const PN_STORY_DD = 'font-mono text-[0.9375rem] font-medium';

// ---------- Estado vazio ----------

export const PN_EMPTY = 'flex max-w-[600px] flex-col items-start gap-2.5 rounded-(--radius-card) border border-line bg-surface p-8';
export const PN_EMPTY_H2 = 'font-display text-[1.375rem] font-semibold tracking-[-0.02em]';
export const PN_EMPTY_P = 'text-[0.9375rem] text-muted';
export const PN_EMPTY_ACTIONS = 'mt-2 flex flex-wrap gap-2';

// ---------- Gaveta ----------

/** A gaveta lateral (embaixo, ocupando a largura, no celular e no tablet). */
export const PN_DRAWER =
  'fixed top-0 right-0 bottom-0 z-35 flex w-[min(380px,100vw)] animate-[pn-drawer-in_260ms_cubic-bezier(0.16,1,0.3,1)] flex-col gap-4 overflow-y-auto border-l border-line bg-surface p-6 pb-[calc(24px+var(--nav-clearance)+env(safe-area-inset-bottom))] shadow-(--shadow-float) motion-reduce:animate-none max-[1099px]:top-auto max-[1099px]:max-h-[82vh] max-[1099px]:w-screen max-[1099px]:rounded-t-(--radius-card) max-[1099px]:border-t max-[1099px]:border-l-0';
export const PN_DRAWER_HEAD = 'flex items-center gap-2';
export const PN_DRAWER_CLOSE =
  'ml-auto grid size-8 cursor-pointer place-items-center rounded-full border border-line bg-surface-high text-[1rem] text-ink max-[899px]:size-11';
export const PN_STATS = 'grid grid-cols-[1fr_1fr] gap-2';
export const PN_STAT = 'grid gap-1.5 rounded-[14px] border border-line bg-surface px-3.5 py-3';
export const PN_STAT_DT = 'font-mono text-[0.6875rem] tracking-[0.06em] text-muted uppercase';
export const PN_STAT_DD = 'font-mono text-[1.375rem] font-medium tracking-[-0.02em]';
export const PN_STAT_SMALL = 'font-sans text-[0.75rem] tracking-[0] text-muted';
export const PN_STAT_B = 'font-mono font-medium text-danger';
/** Cartão de gráfico dentro da gaveta (um `pn-stat` mais folgado). */
export const PN_DRAWER_CHART = 'grid gap-2.5 rounded-[14px] border border-line bg-surface p-4';

// ---------- Relatórios (lista de exemplo e lista real) ----------

export const PN_REPORT_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,420px),1fr))] gap-4';
export const PN_REPORT_HEAD = 'flex items-start justify-between gap-3';
export const PN_REPORT_H3 = 'mb-1 font-display text-[1.25rem] font-semibold tracking-[-0.02em]';
export const PN_REPORT_STATS = 'grid grid-cols-3 gap-2';
export const PN_REPORT_ACTIONS = 'mt-auto flex flex-wrap items-center gap-2';
export const PN_STATUS =
  'rounded-full px-3 py-[3px] text-[0.75rem] font-medium whitespace-nowrap data-[status=agendado]:bg-sched-wash data-[status=agendado]:text-sched-text data-[status=gerando]:bg-warn-wash data-[status=gerando]:text-warn-text data-[status=pronto]:bg-ok-wash data-[status=pronto]:text-ok';
