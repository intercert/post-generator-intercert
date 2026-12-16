'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { needsWork } from '@/lib/calendar';
import { isActivePath, NAV_ITEMS } from '@/lib/nav';
import { useCalendar } from '@/lib/use-calendar';
import { useToday } from '@/lib/use-today';
import { NAV_ICONS } from '@/components/nav-icons';

/**
 * Dock flutuante com as telas do painel. O item da tela aberta mostra o nome; com o mouse sobre o dock
 * ou o foco dentro dele, todos mostram (a regra está no CSS). Todo item tem rótulo acessível.
 */
export default function Dock() {
  const pathname = usePathname();
  const today = useToday();
  const entries = useCalendar();

  const pending = today ? entries.filter((e) => e.date <= today && needsWork(e.status)).length : 0;
  const firstCreate = NAV_ITEMS.findIndex((item) => item.create);

  return (
    <nav className="dock" aria-label="Principal">
      <ul>
        {NAV_ITEMS.map((item, index) => {
          const active = isActivePath(item.href, pathname);
          const showPending = item.id === 'calendario' && pending > 0;
          const label = showPending
            ? `${item.label}, ${pending} ${pending === 1 ? 'post pendente' : 'posts pendentes'} até hoje`
            : item.label;
          return (
            <li key={item.id} className="dock-entry">
              {index === firstCreate && firstCreate > 0 && <span className="dock-divider" aria-hidden="true" />}
              <Link
                href={item.href}
                className={item.create ? 'dock-item dock-create' : 'dock-item'}
                aria-current={active ? 'page' : undefined}
                aria-label={label}
              >
                {NAV_ICONS[item.id]}
                <span className="dock-label" aria-hidden="true">
                  {item.label}
                </span>
                {showPending && <i className="dock-dot" aria-hidden="true" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
