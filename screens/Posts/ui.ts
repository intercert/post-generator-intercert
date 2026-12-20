// Classes usadas pelo cartão da grade e pela gaveta de detalhe.

// Miniatura do post: o degradê muda com o tom (data-tone de 1 a 6).
export const ART =
  'relative flex flex-col justify-between gap-3 overflow-hidden p-3 rounded-2xl text-white bg-(image:--art-1) data-[tone=2]:bg-(image:--art-2) data-[tone=3]:bg-(image:--art-3) data-[tone=4]:bg-(image:--art-4) data-[tone=5]:bg-(image:--art-5) data-[tone=6]:bg-(image:--art-6)';
// Rótulo e valor dos números (cartão da grade e quadro da gaveta).
export const STAT_DT = 'text-muted font-mono text-[0.6875rem] tracking-[0.06em] uppercase';
export const TONE = 'data-[tone=pop]:text-pop-text data-[tone=sched]:text-sched-text';
