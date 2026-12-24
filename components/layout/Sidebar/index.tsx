'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GROUP_ICONS } from '@/components/ui/NavIcons';
import NavBadgeMark from '@/components/ui/NavBadgeMark';
import { useNavBadges } from '@/lib/use-nav-badges';
import { groupForPath, isActivePath, NAV_SECTIONS } from '@/lib/nav';
import { navBadge } from '@/lib/nav-badges';
import { useNavPinned } from '@/lib/use-nav-pinned';
import { cn } from '@/lib/utils';

/**
 * Barra lateral (a partir de 640 px): estreita, só com ícones; abre com o mouse, com o foco do teclado ou fixada pelo
 * botão. Ela ocupa lugar no layout, então abrir empurra o conteúdo em vez de cobri-lo. O atraso no mouse evita que a
 * tela se mexa quando o ponteiro só passa por ali.
 *
 * Um item por seção; as telas de dentro são as abas do topo (components/layout/SectionTabs).
 */
const ASIDE =
  'group/nav sticky top-3 z-1 flex flex-col flex-none self-start w-16 h-[calc(100dvh_-_24px)] my-3 ml-3 border border-line rounded-3xl bg-nav-bg [backdrop-filter:blur(24px)_saturate(1.4)] shadow-(--shadow-float) overflow-hidden [transition:width_200ms_ease] hover:w-56 hover:delay-150 has-focus-visible:w-56 [html[data-nav=fixa]_&]:w-56 max-sm:hidden print:hidden!';
/** O que só aparece com a barra aberta. */
const REVEAL =
  'whitespace-nowrap opacity-0 [transition:opacity_200ms_ease] group-hover/nav:opacity-100 group-hover/nav:delay-150 group-has-focus-visible/nav:opacity-100 [html[data-nav=fixa]_&]:opacity-100';
/** `-outline-offset-3!` porque a barra corta o que passa da borda, inclusive o contorno de foco. */
const ITEM_BASE =
  'group/item relative flex flex-none items-center gap-3 w-full h-8 px-[10px] border-0 rounded-full bg-transparent text-muted text-[0.875rem] font-medium no-underline cursor-pointer [transition:background-color_160ms,color_160ms] focus-visible:-outline-offset-3! [&_svg]:flex-none [&_svg]:size-5';
const ITEM = `${ITEM_BASE} hover:bg-surface-variant hover:text-ink data-atual:bg-surface-variant data-atual:text-ink data-atual:[&_svg]:text-accent-text aria-pressed:text-ink aria-pressed:[&_svg]:text-accent-text`;
const ITEM_CREATE = cn(ITEM_BASE, 'bg-accent text-on-accent hover:bg-accent-hover data-atual:bg-accent-hover');

/** Onde o aviso fica: sobre o ícone, que é o que sobra com a barra estreita. */
const MARK = 'top-0.5 left-[24px]';

const ICON_PIN = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 4h6M10 4v6l-3 4h10l-3-4V4M12 14v6" />
  </svg>
);

export default function Sidebar() {
  const pathname = usePathname();
  const badges = useNavBadges();
  const { pinned, toggle } = useNavPinned();
  const current = groupForPath(pathname);

  return (
    <aside className={ASIDE}>
      <nav className="flex-1 min-h-0 px-2 py-2 overflow-x-hidden overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--line-strong)_transparent]" aria-label="Principal">
        <ul className="flex flex-col gap-1">
          {NAV_SECTIONS.map(({ group, label, item }) => {
            const badge = navBadge(item.id, badges);
            const active = current === group;
            return (
              <li key={group}>
                <Link
                  href={item.href}
                  className={item.create ? ITEM_CREATE : cn(ITEM, 'h-9')}
                  data-atual={active || undefined}
                  aria-current={isActivePath(item.href, pathname) ? 'page' : active || undefined}
                  aria-label={badge ? `${label}, ${badge.label}` : label}
                >
                  {GROUP_ICONS[group]}
                  <span className={REVEAL} aria-hidden="true">
                    {label}
                  </span>
                  {badge && <NavBadgeMark badge={badge} className={MARK} />}
                </Link>
              </li>
            );
          })}
        </ul>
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
