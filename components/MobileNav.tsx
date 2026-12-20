'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { GROUP_ICONS, NAV_ICONS } from '@/components/nav-icons';
import NavBadgeMark from '@/components/ui/NavBadgeMark';
import { navItemLabel, useNavBadges } from '@/components/nav-items';
import { isActivePath, MOBILE_MAIN_IDS, NAV_GROUPS, NAV_ITEMS, type NavItem } from '@/lib/nav';
import { navBadge } from '@/lib/nav-badges';
import { cn } from '@/lib/utils';

/** Barra de baixo do celular (até 639 px): as 4 telas principais e "Mais", que abre as demais numa folha. */
const BAR =
  'fixed inset-x-0 bottom-0 z-30 flex px-1 pt-1 pb-[calc(4px_+_env(safe-area-inset-bottom))] border-t border-line bg-nav-bg [backdrop-filter:blur(24px)_saturate(1.4)] sm:hidden print:hidden!';
const TAB =
  'relative flex flex-[1_1_0] flex-col items-center justify-center min-w-0 h-11 p-0 border-0 rounded-2xl bg-transparent text-muted text-[0.625rem] font-medium leading-3 no-underline cursor-pointer [&_svg]:flex-none [&_svg]:size-[18px] aria-[current=page]:bg-surface-variant aria-[current=page]:text-ink data-active:bg-surface-variant data-active:text-ink';
const TAB_ITEM = `${TAB} aria-[current=page]:[&_svg]:text-accent-text data-active:[&_svg]:text-accent-text`;
const TAB_CREATE = cn(TAB, 'bg-accent text-on-accent aria-[current=page]:bg-accent-hover aria-[current=page]:text-on-accent');
/** Folha do "Mais": <dialog> modal colado embaixo, com o foco preso e Esc para fechar. */
const SHEET =
  'w-screen max-w-none max-h-[80vh] mt-auto mx-0 mb-0 px-3 pt-2 pb-[calc(12px_+_env(safe-area-inset-bottom))] overflow-y-auto border-0 border-t border-line rounded-t-3xl bg-palette-bg [backdrop-filter:blur(24px)] shadow-(--shadow-float) text-ink backdrop:bg-[rgba(0,0,0,0.55)]';
const SHEET_ITEM =
  'flex items-center gap-2.5 min-h-11 px-3 rounded-xl text-muted text-[0.875rem] font-medium no-underline [&_svg]:flex-none [&_svg]:size-[18px] aria-[current=page]:bg-surface-variant aria-[current=page]:text-ink aria-[current=page]:[&_svg]:text-accent-text';

const MAIN_ITEMS = MOBILE_MAIN_IDS.map((id) => NAV_ITEMS.find((item) => item.id === id)).filter((item): item is NavItem => Boolean(item));
const REST = NAV_ITEMS.filter((item) => !MOBILE_MAIN_IDS.includes(item.id));

const ICON_MORE = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
    <path d="M5 12h.01M12 12h.01M19 12h.01" />
  </svg>
);

export default function MobileNav() {
  const pathname = usePathname();
  const badges = useNavBadges();
  const [open, setOpen] = useState(false);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const restActive = REST.some((item) => isActivePath(item.href, pathname));

  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    if (open && !sheet.open) sheet.showModal();
    if (!open && sheet.open) sheet.close();
  }, [open]);

  // Também fecha quando a tela troca por outro caminho (atalho, ⌘K, voltar do navegador).
  useEffect(() => {
    sheetRef.current?.close();
  }, [pathname]);

  return (
    <>
      <nav className={BAR} aria-label="Principal">
        {MAIN_ITEMS.map((item) => {
          const badge = navBadge(item.id, badges);
          return (
            <Link
              key={item.id}
              href={item.href}
              className={item.create ? TAB_CREATE : TAB_ITEM}
              aria-current={isActivePath(item.href, pathname) ? 'page' : undefined}
              aria-label={navItemLabel(item, badges)}
            >
              {NAV_ICONS[item.id]}
              <span className="max-w-full truncate" aria-hidden="true">
                {item.label}
              </span>
              {badge && <NavBadgeMark badge={badge} className="top-0.5 left-[calc(50%_+_5px)]" />}
            </Link>
          );
        })}
        <button type="button" className={TAB_ITEM} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} data-active={restActive || undefined}>
          {ICON_MORE}
          <span>Mais</span>
        </button>
      </nav>

      <dialog ref={sheetRef} className={SHEET} aria-label="Mais telas" onClose={() => setOpen(false)} onClick={(e) => e.target === sheetRef.current && setOpen(false)}>
        <div className="flex justify-end">
          <button type="button" className="min-h-11 px-3 border-0 rounded-full bg-transparent text-muted text-[0.875rem] font-medium cursor-pointer" onClick={() => setOpen(false)}>
            Fechar
          </button>
        </div>
        {NAV_GROUPS.map((group) => {
          const items = REST.filter((item) => item.group === group);
          if (items.length === 0) return null;
          return (
            <section key={group} className="mb-2">
              <h2 className="flex items-center gap-2 px-3 py-1 text-ink text-[0.875rem] font-semibold [&_svg]:size-[18px] [&_svg]:text-accent-text">
                {GROUP_ICONS[group]}
                {group}
              </h2>
              <ul className="grid grid-cols-2 gap-1">
                {items.map((item) => (
                  <li key={item.id}>
                    <Link href={item.href} className={SHEET_ITEM} aria-current={isActivePath(item.href, pathname) ? 'page' : undefined} onClick={() => setOpen(false)}>
                      {NAV_ICONS[item.id]}
                      <span>{item.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </dialog>
    </>
  );
}
