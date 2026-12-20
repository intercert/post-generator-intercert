import type { CalendarEntry, EntryStatus, Slot } from '@/lib/calendar';

// Classes e regras que mais de um bloco do Calendário usa (as classes inteiras, para o Tailwind achar)

export const TEXTAREA = 'min-h-36 resize-y leading-[1.5]';

export const LABEL_PLAIN = 'font-[650]';

export const CAPTION_HEAD = 'flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-2';

export const CALLOUT = 'mt-3 px-4 py-3 border-l-4 border-accent rounded-[4px] bg-accent-wash text-ink';

export const TOUCH = '[@media(max-width:899px)]:min-h-11';

export const entryLabel = (e: Pick<CalendarEntry, 'ocasioes' | 'objetivo'>) => e.ocasioes[0] ?? e.objetivo;

/** Marca antes do nome do post na grade: ✓ gerado ou postado, ◷ agendado. */
export const statusMark = (status: EntryStatus) => (status === 'pendente' ? '' : status === 'agendado' ? '◷ ' : '✓ ');

export const ordinal = (slot: Slot) => `${slot}º`;

/** Rola até a mensagem de erro quando ela aparece (função fixa: não rola de novo a cada tecla). */
export const showNode = (el: HTMLElement | null) => {
  el?.scrollIntoView({ block: 'nearest' });
};

/** Leva até o dia pedido em ?data=. No quadro seguinte, para não perder para a rolagem da navegação. */
export const scrollToDay = (el: HTMLElement | null) => {
  if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'center' }));
};
