'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId } from 'react';
import { NAV_ICONS } from '@/components/nav-icons';
import { navItemLabel, usePendingCount } from '@/components/nav-items';
import { isActivePath, NAV_GROUPS, NAV_ITEMS } from '@/lib/nav';
import { useNavPinned } from '@/lib/use-nav-pinned';
import { cn } from '@/lib/utils';

/**
 * Barra lateral (a partir de 640 px): estreita, só com ícones; abre com o mouse, com o foco do teclado ou fixada pelo
 * botão. Ela ocupa lugar no layout, então abrir empurra o conteúdo em vez de cobri-lo. O atraso no mouse evita que a
 * tela se mexa quando o ponteiro só passa por ali.
 */
const ASIDE =
  'group/nav sticky top-3 z-1 flex flex-col flex-none self-start w-16 h-[calc(100dvh_-_24px)] my-3 ml-3 border border-line rounded-3xl bg-nav-bg [backdrop-filter:blur(24px)_saturate(1.4)] shadow-(--shadow-float) overflow-hidden [transition:width_200ms_ease] hover:w-56 hover:delay-150 has-focus-visible:w-56 [html[data-nav=fixa]_&]:w-56 max-sm:hidden print:hidden!';
/** O que só aparece com a barra aberta. */
const REVEAL =
  'whitespace-nowrap opacity-0 [transition:opacity_200ms_ease] group-hover/nav:opacity-100 group-hover/nav:delay-150 group-has-focus-visible/nav:opacity-100 [html[data-nav=fixa]_&]:opacity-100';
/** Com a barra estreita, um traço separa os grupos no lugar do nome. */
const RULE =
  'absolute inset-x-3 top-1/2 h-px bg-line [transition:opacity_200ms_ease] group-hover/nav:opacity-0 group-has-focus-visible/nav:opacity-0 [html[data-nav=fixa]_&]:opacity-0';
/** `-outline-offset-3!` porque a barra corta o que passa da borda, inclusive o contorno de foco. */
const ITEM_BASE =
  'group/item relative flex flex-none items-center gap-3 w-full h-8 px-[10px] border-0 rounded-full bg-transparent text-muted text-[0.875rem] font-medium no-underline cursor-pointer [transition:background-color_160ms,color_160ms] focus-visible:-outline-offset-3! [&_svg]:flex-none [&_svg]:size-5';
const ITEM = `${ITEM_BASE} hover:bg-surface-variant hover:text-ink aria-[current=page]:bg-surface-variant aria-[current=page]:text-ink aria-[current=page]:[&_svg]:text-accent-text aria-pressed:text-ink aria-pressed:[&_svg]:text-accent-text`;
const ITEM_CREATE = cn(ITEM_BASE, 'bg-accent text-on-accent hover:bg-accent-hover aria-[current=page]:bg-accent-hover');

const ICON_PIN = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 4h6M10 4v6l-3 4h10l-3-4V4M12 14v6" />
  </svg>
);

export default function Sidebar() {
  const pathname = usePathname();
  const pending = usePendingCount();
  const { pinned, toggle } = useNavPinned();
  const headingId = useId();

  return (
    <aside className={ASIDE}>
      <nav className="flex-1 min-h-0 px-2 py-2 overflow-x-hidden overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--line-strong)_transparent]" aria-label="Principal">
        {NAV_GROUPS.map((group, index) => (
          <div key={group}>
            <div className="relative flex items-center h-6 px-[12px]">
              {index > 0 && <span className={RULE} aria-hidden="true" />}
              <span id={`${headingId}-${index}`} className={cn(REVEAL, 'text-muted font-mono text-[0.6875rem] font-semibold tracking-[0.08em] uppercase')}>
                {group}
              </span>
            </div>
            <ul className="flex flex-col gap-0.5" aria-labelledby={`${headingId}-${index}`}>
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    className={item.create ? ITEM_CREATE : ITEM}
                    aria-current={isActivePath(item.href, pathname) ? 'page' : undefined}
                    aria-label={navItemLabel(item, pending)}
                  >
                    {NAV_ICONS[item.id]}
                    <span className={REVEAL} aria-hidden="true">
                      {item.label}
                    </span>
                    {item.id === 'calendario' && pending > 0 && (
                      <i className="absolute top-1 left-[26px] size-2.5 border-2 border-surface-high rounded-full bg-danger" aria-hidden="true" />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex-none p-2 border-t border-line">
        <button type="button" className={ITEM} onClick={toggle} aria-pressed={pinned} aria-label="Fixar o menu aberto">
          {ICON_PIN}
          <span className={REVEAL} aria-hidden="true">
            Fixar aberto
          </span>
        </button>
      </div>
    </aside>
  );
}
