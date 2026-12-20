import type { NavBadge } from '@/lib/nav-badges';
import { cn } from '@/lib/utils';

/** A marca de um aviso no menu: ponto (sem número) ou contador; vermelho quando pede atenção. Quem usa a posiciona. */
export default function NavBadgeMark({ badge, className }: { badge: NavBadge; className?: string }) {
  if (badge.text === null) return <i className={cn('absolute size-2.5 border-2 border-surface-high rounded-full bg-danger', className)} aria-hidden="true" />;
  return (
    <i
      className={cn(
        'absolute grid place-items-center min-w-4 h-4 px-1 rounded-full font-mono text-[0.625rem] not-italic font-semibold leading-none',
        badge.urgent ? 'bg-danger text-white' : 'bg-accent text-on-accent',
        className
      )}
      aria-hidden="true"
    >
      {badge.text}
    </i>
  );
}
