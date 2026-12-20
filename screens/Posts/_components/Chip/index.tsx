import { cn } from '@/lib/utils';
import type { ChipProps } from './types';

// Etiquetas sobre a miniatura e no alto da gaveta.
const CHIP = 'inline-flex items-center gap-1 px-2.5 py-[3px] rounded-full font-mono text-[0.75rem] font-medium tracking-[0.04em] whitespace-nowrap';
const CHIP_KIND = {
  tipo: 'bg-[#0a0a0b] text-[#f4f4f6] uppercase',
  agendado: 'bg-sched text-(color:--on-sched) font-sans tracking-[0]',
  origem: 'bg-[rgba(10,10,11,0.72)] text-[#f4f4f6] font-sans tracking-[0] backdrop-blur-[8px]',
  publicado: 'bg-pop text-on-pop font-sans tracking-[0]'
} as const;

export default function Chip({ kind, className, children }: ChipProps) {
  return (
    <span className={cn(CHIP, CHIP_KIND[kind], className)} data-kind={kind}>
      {children}
    </span>
  );
}
