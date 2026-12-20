'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useState } from 'react';
import { GROUP_ICONS, NAV_ICONS } from '@/components/ui/NavIcons';
import NavBadgeMark from '@/components/ui/NavBadgeMark';
import { navItemLabel, useNavBadges } from '@/lib/use-nav-badges';
import { groupForPath, groupItems, isActivePath, NAV_GROUPS, NAV_ITEMS, type NavGroup, type NavItem } from '@/lib/nav';
import { navBadge } from '@/lib/nav-badges';
import { useNavPinned } from '@/lib/use-nav-pinned';
import { cn } from '@/lib/utils';

/**
 * Barra lateral (a partir de 640 px): estreita, só com ícones; abre com o mouse, com o foco do teclado ou fixada pelo
 * botão. Ela ocupa lugar no layout, então abrir empurra o conteúdo em vez de cobri-lo. O atraso no mouse evita que a
 * tela se mexa quando o ponteiro só passa por ali.
 *
 * As telas ficam em grupos recolhíveis, para caber num monitor baixo: estreita, mostra um ícone por grupo; aberta,
 * mostra os nomes e só um grupo expandido (o da tela atual, até a pessoa escolher outro).
 */
const ASIDE =
  'group/nav sticky top-3 z-1 flex flex-col flex-none self-start w-16 h-[calc(100dvh_-_24px)] my-3 ml-3 border border-line rounded-3xl bg-nav-bg [backdrop-filter:blur(24px)_saturate(1.4)] shadow-(--shadow-float) overflow-hidden [transition:width_200ms_ease] hover:w-56 hover:delay-150 has-focus-visible:w-56 data-aberto:w-56 [html[data-nav=fixa]_&]:w-56 max-sm:hidden print:hidden!';
/** O que só aparece com a barra aberta. */
const REVEAL =
  'whitespace-nowrap opacity-0 [transition:opacity_200ms_ease] group-hover/nav:opacity-100 group-hover/nav:delay-150 group-has-focus-visible/nav:opacity-100 group-data-aberto/nav:opacity-100 [html[data-nav=fixa]_&]:opacity-100';
/** Telas de um grupo: fechadas, somem também do teclado e do leitor de tela (`invisible`). */
const PANEL = 'grid grid-rows-[0fr] invisible [transition:grid-template-rows_200ms_ease,visibility_200ms]';
/** O grupo escolhido só se abre com a barra aberta; estreita, fica só o ícone. */
const PANEL_OPEN =
  'group-hover/nav:grid-rows-[1fr] group-hover/nav:visible group-hover/nav:delay-150 group-has-focus-visible/nav:grid-rows-[1fr] group-has-focus-visible/nav:visible group-data-aberto/nav:grid-rows-[1fr] group-data-aberto/nav:visible [html[data-nav=fixa]_&]:grid-rows-[1fr] [html[data-nav=fixa]_&]:visible';
/** `-outline-offset-3!` porque a barra corta o que passa da borda, inclusive o contorno de foco. */
const ITEM_BASE =
  'group/item relative flex flex-none items-center gap-3 w-full h-8 px-[10px] border-0 rounded-full bg-transparent text-muted text-[0.875rem] font-medium no-underline cursor-pointer [transition:background-color_160ms,color_160ms] focus-visible:-outline-offset-3! [&_svg]:flex-none [&_svg]:size-5';
const ITEM = `${ITEM_BASE} hover:bg-surface-variant hover:text-ink aria-[current=page]:bg-surface-variant aria-[current=page]:text-ink aria-[current=page]:[&_svg]:text-accent-text aria-pressed:text-ink aria-pressed:[&_svg]:text-accent-text`;
const ITEM_CREATE = cn(ITEM_BASE, 'bg-accent text-on-accent hover:bg-accent-hover aria-[current=page]:bg-accent-hover');

const ICON_CHEVRON = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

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
  const panelId = useId();
  const current = groupForPath(pathname);
  // undefined: ninguém escolheu, vale o grupo da tela atual; null: a pessoa fechou todos.
  const [choice, setChoice] = useState<NavGroup | null>();
  // Abre a barra quando o clique num grupo vem sem mouse nem foco visível (toque, leitor de tela).
  const [peek, setPeek] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setChoice(undefined);
    setPeek(false);
  }
  const openGroup = choice === undefined ? current : choice;

  const renderItem = (item: NavItem) => {
    const badge = navBadge(item.id, badges);
    return (
      <li key={item.id}>
        <Link
          href={item.href}
          className={item.create ? ITEM_CREATE : ITEM}
          aria-current={isActivePath(item.href, pathname) ? 'page' : undefined}
          aria-label={navItemLabel(item, badges)}
        >
          {NAV_ICONS[item.id]}
          <span className={REVEAL} aria-hidden="true">
            {item.label}
          </span>
          {badge && <NavBadgeMark badge={badge} className={MARK} />}
        </Link>
      </li>
    );
  };

  return (
    <aside
      className={ASIDE}
      data-aberto={peek || undefined}
      onMouseLeave={() => setPeek(false)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setPeek(false)}
      onKeyDown={(e) => e.key === 'Escape' && setPeek(false)}
    >
      <nav className="flex-1 min-h-0 px-2 py-2 overflow-x-hidden overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--line-strong)_transparent]" aria-label="Principal">
        <ul>{NAV_ITEMS.filter((item) => item.create).map(renderItem)}</ul>
        <ul className="flex flex-col gap-1 mt-2 pt-2 border-t border-line">
          {NAV_GROUPS.map((group, index) => {
            const items = groupItems(group);
            const open = openGroup === group;
            // Fechado, o grupo mostra o aviso do que está dentro (o contador antes do ponto)
            const inside = items.map((item) => navBadge(item.id, badges)).filter((b) => b !== null);
            const alert = inside.find((b) => b.text !== null) ?? inside[0];
            return (
              <li key={group}>
                <button
                  type="button"
                  id={`${panelId}-botao-${index}`}
                  // Com a tela atual num grupo fechado (ou a barra estreita), o ícone do grupo a indica.
                  className={cn(ITEM, 'h-9 font-semibold text-ink', current === group && '[&_svg]:text-accent-text', current === group && !open && 'bg-surface-variant')}
                  aria-expanded={open}
                  aria-controls={`${panelId}-${index}`}
                  aria-label={[group, ...inside.map((b) => b.label)].join(', ')}
                  onClick={(e) => {
                    // Na barra estreita o clique sempre abre o grupo; aberta, alterna.
                    const narrow = (e.currentTarget.closest('aside')?.offsetWidth ?? 0) < 100;
                    setChoice(open && !narrow ? null : group);
                    setPeek(true);
                  }}
                >
                  {GROUP_ICONS[group]}
                  <span className={cn(REVEAL, 'flex-1 text-left')} aria-hidden="true">
                    {group}
                  </span>
                  <span className={cn(REVEAL, '[&_svg]:size-4 [transition:opacity_200ms_ease,rotate_200ms_ease]', open && 'rotate-180')} aria-hidden="true">
                    {ICON_CHEVRON}
                  </span>
                  {alert && !open && <NavBadgeMark badge={alert} className={MARK} />}
                </button>
                <div id={`${panelId}-${index}`} className={cn(PANEL, open && PANEL_OPEN)}>
                  <ul className="flex flex-col gap-0.5 min-h-0 overflow-hidden" aria-labelledby={`${panelId}-botao-${index}`}>
                    {items.map(renderItem)}
                  </ul>
                </div>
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
