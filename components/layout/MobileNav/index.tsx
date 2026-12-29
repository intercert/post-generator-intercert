'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GROUP_ICONS, ICON_MORE } from '@/components/ui/NavIcons';
import NavBadgeMark from '@/components/ui/NavBadgeMark';
import { useNavBadges } from '@/lib/use-nav-badges';
import { groupForPath, isActivePath, MOBILE_MORE, MOBILE_SECTIONS } from '@/lib/nav';
import { navBadge } from '@/lib/nav-badges';
import { cn } from '@/lib/utils';

/** Barra de baixo do celular (até 639 px): as seções do dia a dia e o "Mais", com as outras; as telas de dentro são as abas do topo. */
const BAR =
  'fixed inset-x-0 bottom-0 z-30 flex px-1 pt-1 pb-[calc(4px_+_env(safe-area-inset-bottom))] border-t border-line bg-nav-bg [backdrop-filter:blur(24px)_saturate(1.4)] sm:hidden print:hidden!';
const TAB =
  'relative flex flex-[1_1_0] flex-col items-center justify-center min-w-0 h-11 p-0 rounded-2xl text-muted text-[0.625rem] font-medium leading-3 no-underline [&_svg]:flex-none [&_svg]:size-[18px]';
const TAB_ITEM = `${TAB} data-atual:bg-surface-variant data-atual:text-ink data-atual:[&_svg]:text-accent-text`;
const TAB_CREATE = cn(TAB, 'bg-accent text-on-accent data-atual:bg-accent-hover');
/** `popover` nativo: fecha com Esc e com o toque fora, e fica acima de tudo. */
const MORE_ID = 'nav-mais';
const MORE =
  'fixed inset-auto right-2 bottom-[calc(60px_+_env(safe-area-inset-bottom))] m-0 w-56 p-2 border border-line rounded-2xl bg-surface text-ink shadow-(--shadow-float)';
const MORE_ITEM =
  'flex items-center gap-3 min-h-11 px-3 rounded-xl text-ink text-[0.9375rem] font-medium no-underline data-atual:bg-surface-variant data-atual:[&_svg]:text-accent-text';

export default function MobileNav() {
  const pathname = usePathname();
  const badges = useNavBadges();
  const current = groupForPath(pathname);
  const more = useRef<HTMLDivElement>(null);
  const inMore = MOBILE_MORE.some((s) => s.group === current);

  return (
    <nav className={BAR} aria-label="Principal">
      {MOBILE_SECTIONS.map(({ group, label, item }) => {
        const badge = navBadge(item.id, badges);
        const active = current === group;
        return (
          <Link
            key={group}
            href={item.href}
            className={item.create ? TAB_CREATE : TAB_ITEM}
            data-atual={active || undefined}
            aria-current={isActivePath(item.href, pathname) ? 'page' : active || undefined}
            aria-label={badge ? `${label}, ${badge.label}` : label}
          >
            {GROUP_ICONS[group]}
            <span className="max-w-full truncate" aria-hidden="true">
              {label}
            </span>
            {badge && <NavBadgeMark badge={badge} className="top-0.5 left-[calc(50%_+_5px)]" />}
          </Link>
        );
      })}
      <button type="button" className={cn(TAB_ITEM, 'border-0 bg-transparent cursor-pointer')} popoverTarget={MORE_ID} data-atual={inMore || undefined}>
        {ICON_MORE}
        <span>Mais</span>
      </button>
      <div ref={more} id={MORE_ID} popover="auto" className={MORE}>
        <ul className="flex flex-col gap-1">
          {MOBILE_MORE.map(({ group, label, item }) => (
            <li key={group}>
              <Link
                href={item.href}
                className={MORE_ITEM}
                data-atual={current === group || undefined}
                aria-current={isActivePath(item.href, pathname) ? 'page' : current === group || undefined}
                onClick={() => more.current?.hidePopover()}
              >
                {GROUP_ICONS[group]}
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
