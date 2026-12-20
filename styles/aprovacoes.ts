// Estilos que as peças da tela Aprovações repartem. As classes ficam escritas por inteiro para o Tailwind achá-las.

/** Texto de apoio, de erro e de sucesso (14px). Dentro de um bloco da gaveta o parágrafo fica em 15px: use os `BLOCK_*`. */
export const SOFT = 'text-muted text-[0.875rem]';
export const ERROR = 'text-danger text-[0.875rem]';
export const OK = 'text-ink text-[0.875rem]';
export const BLOCK_SOFT = 'text-muted text-[0.9375rem]';
export const BLOCK_ERROR = 'text-danger text-[0.9375rem]';
export const BLOCK_TEXT = 'text-[0.9375rem]';

/** Campo com rótulo em cima. */
export const FIELD = 'flex flex-col gap-1.5 min-w-0';

/** Linha pequena em fonte de números (agente, tipo e hora). */
export const KICKER = 'flex flex-wrap items-center gap-x-2 gap-y-1.5 text-muted font-mono text-[0.75rem]';

/** Linha de botões. */
export const ACTIONS = 'flex flex-wrap gap-2';

/** Bloco da gaveta (justificativa, parecer, plano e aprovação do cliente). */
export const BLOCK = 'flex flex-col gap-2 p-4 border border-line rounded-(--radius-control) bg-surface-high';
export const BLOCK_TITLE = 'text-[0.9375rem] font-[650]';

/** Cartão do painel (o `pn-card` do painel.css), sem o espaço entre os blocos. */
export const PN_CARD = 'relative flex flex-col min-w-0 p-6 overflow-hidden border border-line rounded-(--radius-card) bg-surface';

/** Tela vazia ou de erro (o `pn-empty` do painel.css). */
export const EMPTY = 'flex flex-col items-start gap-2.5 max-w-[600px] p-8 border border-line rounded-(--radius-card) bg-surface';
export const EMPTY_TITLE = 'font-display text-[1.375rem] font-semibold tracking-[-0.02em]';
export const EMPTY_TEXT = 'text-muted text-[0.9375rem]';
export const EMPTY_ACTIONS = 'flex flex-wrap gap-2 mt-2';

/** Cada `<i>` do esqueleto da caixa (a animação `pn-pulse` está em painel.css). */
export const SKELETON = 'rounded-lg bg-surface-variant motion-safe:animate-[pn-pulse_1.4s_ease-in-out_infinite]';
