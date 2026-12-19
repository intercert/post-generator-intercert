// Estilos que as peças da tela Pedidos repartem. As classes ficam escritas por inteiro para o Tailwind achá-las.

// Cartão, pílula, dica e os campos do formulário são os mesmos das outras telas da agência.
export { CARD, CHIP, FIELD, HINT, LABEL, SEG, SEG_INPUT, SEG_OPT, SEG_PILL } from '@/app/_agencia/ui';

/** Linha de botões. */
export const ACTIONS = 'flex flex-wrap items-center gap-2';

/** Bolinha que pulsa enquanto algo está sendo feito (a animação `pd-pulse` está em pedidos.css). */
export const DOT = 'inline-block w-2 h-2 rounded-full bg-accent animate-[pd-pulse_1.2s_ease-in-out_infinite] motion-reduce:animate-none';

/** Texto de um campo: no foco o contorno encosta no controle (1px), como era. */
export const INPUT =
  'w-full px-3 py-2.5 border border-line rounded-(--radius-control) bg-surface-high text-ink text-[0.9375rem] disabled:opacity-60 focus-visible:outline-2! focus-visible:outline-accent! focus-visible:outline-offset-1!';

/** O rádio das opções em pílula também some (opacity-0) mas, desabilitado, aparece a 60%, como no CSS antigo. */
export const RADIO = 'peer absolute inset-0 opacity-0 cursor-pointer disabled:opacity-60';

/** Nota curta (aviso ou falha) dentro de uma tarefa. */
export const NOTE = 'px-3 py-2 rounded-(--radius-control) bg-surface text-muted text-[0.8125rem]';
export const NOTE_FAILED = 'px-3 py-2 rounded-(--radius-control) bg-danger-wash text-ink text-[0.8125rem]';

const TONE_NEUTRAL = 'bg-surface-variant text-ink';
const TONE_WARN = 'bg-warn-wash text-warn-text';
const TONE_OK = 'bg-ok-wash text-ok';
const TONE_ACCENT = 'bg-accent-wash text-accent-text';
const TONE_DANGER = 'bg-danger-wash text-danger';

const REQUEST_CHIP: Record<string, string> = { concluido: TONE_OK, em_andamento: TONE_ACCENT };
const TASK_CHIP: Record<string, string> = { aguardando_aprovacao: TONE_WARN, aprovada: TONE_OK, em_andamento: TONE_ACCENT, falhou: TONE_DANGER };
const VERDICT_CHIP: Record<string, string> = { ajustar: TONE_WARN, ok: TONE_OK, revisar: TONE_DANGER };

/** Cor da pílula do estado de um pedido. */
export const requestTone = (estado: string): string => REQUEST_CHIP[estado] ?? TONE_NEUTRAL;
/** Cor da pílula do estado de uma tarefa. */
export const taskTone = (estado: string): string => TASK_CHIP[estado] ?? TONE_NEUTRAL;
/** Cor da pílula do veredito do Revisor. */
export const verdictTone = (veredito: string): string => VERDICT_CHIP[veredito] ?? TONE_NEUTRAL;

/** Aviso que fica sob o formulário (a cor de fundo vem de quem usa). */
export const BANNER = 'flex flex-wrap items-center justify-between gap-2 px-4 py-3 border border-line rounded-(--radius-control) text-ink text-[0.8125rem]';

/** Cada `<i>` do esqueleto de carregamento (sem o ajuste para quem prefere menos movimento, como era). */
export const SKELETON_BAR = 'h-3.5 rounded-[7px] bg-surface-variant animate-[pd-pulse_1.4s_ease-in-out_infinite]';
