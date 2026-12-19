'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { needsWork } from '@/lib/calendar';
import { isActivePath, NAV_ITEMS } from '@/lib/nav';
import { useCalendar } from '@/lib/use-calendar';
import { useToday } from '@/lib/use-today';
import { NAV_ICONS } from '@/components/nav-icons';
import { cn } from '@/lib/utils';

/**
 * Dock: flutua no centro de baixo; no celular (até 639 px) vira uma barra de abas colada nas bordas, só com os ícones.
 * O nome do item aparece no item da tela aberta e, com o mouse ou o foco no dock, em todos.
 */
const DOCK =
  'group/dock fixed bottom-[calc(20px_+_env(safe-area-inset-bottom))] left-1/2 z-30 max-w-[calc(100vw_-_24px)] px-1.5 py-1 border border-line rounded-full bg-dock-bg [backdrop-filter:blur(24px)_saturate(1.4)] shadow-(--shadow-float) [transform:translateX(-50%)] [@media(max-width:639px)]:right-0 [@media(max-width:639px)]:bottom-0 [@media(max-width:639px)]:left-0 [@media(max-width:639px)]:max-w-none [@media(max-width:639px)]:pt-1 [@media(max-width:639px)]:pb-[calc(4px_+_env(safe-area-inset-bottom))] [@media(max-width:639px)]:[border-width:1px_0_0] [@media(max-width:639px)]:rounded-none [@media(max-width:639px)]:[transform:none] print:[body:has(.rp-doc)_&]:hidden!';
const LIST = 'flex items-center gap-1 [@media(max-width:639px)]:justify-between [@media(max-width:639px)]:gap-0';
const ENTRY = 'flex items-center gap-1 [@media(max-width:639px)]:flex-[1_1_0] [@media(max-width:639px)]:min-w-0 [@media(max-width:639px)]:justify-center [@media(max-width:639px)]:gap-0';
const ITEM_BASE =
  'group/item relative inline-flex flex-none items-center h-10 px-[11px] rounded-full text-muted text-[0.875rem] font-medium no-underline whitespace-nowrap [transition:background-color_160ms,color_160ms] [&_svg]:flex-none [&_svg]:size-[18px] hover:bg-surface-variant hover:text-ink aria-[current=page]:bg-surface-variant aria-[current=page]:text-ink [@media(max-width:639px)]:flex-[1_1_0] [@media(max-width:639px)]:justify-center [@media(max-width:639px)]:min-w-11 [@media(max-width:639px)]:h-12 [@media(max-width:639px)]:p-0';
/** Item comum: o ícone da tela aberta ganha a cor de destaque. */
const ITEM = `${ITEM_BASE} aria-[current=page]:[&_svg]:text-accent-text`;
/** O botão azul de criar: cresce com o nome e mantém a cor do texto no ícone. */
const ITEM_CREATE = cn(
  ITEM_BASE,
  'justify-center min-w-10 bg-accent text-on-accent hover:bg-accent-hover hover:text-on-accent aria-[current=page]:bg-accent-hover aria-[current=page]:text-on-accent'
);
const LABEL =
  'max-w-0 ml-0 overflow-hidden opacity-0 whitespace-nowrap [transition:max-width_220ms_ease,margin-left_220ms_ease,opacity_220ms_ease] group-hover/dock:max-w-[120px] group-hover/dock:ml-2 group-hover/dock:opacity-100 group-focus-within/dock:max-w-[120px] group-focus-within/dock:ml-2 group-focus-within/dock:opacity-100 group-aria-[current=page]/item:max-w-[120px] group-aria-[current=page]/item:ml-2 group-aria-[current=page]/item:opacity-100 [@media(max-width:639px)]:hidden';

/** Dock flutuante com as telas do painel. Todo item tem rótulo acessível (o nome visível é só um reforço). */
export default function Dock() {
  const pathname = usePathname();
  const today = useToday();
  const entries = useCalendar();

  const pending = today ? entries.filter((e) => e.date <= today && needsWork(e.status)).length : 0;
  const firstCreate = NAV_ITEMS.findIndex((item) => item.create);

  return (
    <nav className={DOCK} aria-label="Principal">
      <ul className={LIST}>
        {NAV_ITEMS.map((item, index) => {
          const active = isActivePath(item.href, pathname);
          const showPending = item.id === 'calendario' && pending > 0;
          const label = showPending
            ? `${item.label}, ${pending} ${pending === 1 ? 'post pendente' : 'posts pendentes'} até hoje`
            : item.label;
          return (
            <li key={item.id} className={ENTRY}>
              {index === firstCreate && firstCreate > 0 && <span className="w-px h-4 mx-1 bg-line [@media(max-width:639px)]:hidden" aria-hidden="true" />}
              <Link
                href={item.href}
                className={item.create ? ITEM_CREATE : ITEM}
                aria-current={active ? 'page' : undefined}
                aria-label={label}
              >
                {NAV_ICONS[item.id]}
                <span className={LABEL} aria-hidden="true">
                  {item.label}
                </span>
                {showPending && <i className="absolute top-[7px] left-[25px] box-content size-2 border-2 border-surface-high rounded-full bg-danger [@media(max-width:639px)]:top-2" aria-hidden="true" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
