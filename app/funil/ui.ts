// Estilos que as peças da tela Funil repartem. As classes ficam escritas por inteiro para o Tailwind achá-las.

export type Tone = 'espera' | 'ok' | 'neutro' | 'erro' | 'info';

// Cartão, pílula, dica e os campos do formulário são os mesmos das outras telas da agência.
export { CARD, CHIP, FIELD, FIELD_INPUT as INPUT, HINT, LABEL, SEG, SEG_INPUT, SEG_OPT, SEG_PILL } from '@/app/_agencia/ui';

export const H2 = 'font-display text-[1.25rem] font-semibold';

export const FIELD_ERROR = 'text-danger text-[0.8125rem] font-medium';

/** Bolinha que pulsa enquanto algo é escrito (a animação `fn-pulse` está em funil.css). */
export const DOT = 'inline-block flex-none w-2 h-2 rounded-full bg-accent animate-[fn-pulse_1.2s_ease-in-out_infinite] motion-reduce:animate-none';

export const CHIP_TONE: Record<'espera' | 'ok' | 'neutro', string> = {
  espera: 'bg-warn-wash text-warn-text',
  ok: 'bg-ok-wash text-ok',
  neutro: 'bg-surface-variant text-muted'
};

const BANNER = 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 border rounded-(--radius-control) text-ink text-[0.875rem] focus-visible:outline-2! focus-visible:outline-accent!';

export const BANNER_TONE: Record<Tone, string> = {
  espera: `${BANNER} border-warn bg-warn-wash`,
  ok: `${BANNER} border-ok bg-ok-wash`,
  erro: `${BANNER} border-danger bg-danger-wash`,
  info: `${BANNER} border-line bg-accent-wash`,
  neutro: `${BANNER} border-line bg-surface-high`
};

/** Texto de um banner: ocupa o que sobra da linha e deixa os botões irem para baixo quando falta espaço. */
export const BANNER_TEXT = 'min-w-0 flex-[1_1_18rem]';

/** Termo e valor das listas de fatos (briefing, etapa e peça). */
export const DT = 'text-muted text-[0.6875rem] font-semibold tracking-[0.06em] uppercase';
export const DD = 'mt-0.5 [overflow-wrap:anywhere]';

/** Cada `<i>` do esqueleto de carregamento. */
export const SKELETON_BAR = 'h-3.5 rounded-[7px] bg-surface-variant animate-[fn-pulse_1.4s_ease-in-out_infinite] motion-reduce:animate-none';
