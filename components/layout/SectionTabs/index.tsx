'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isActivePath, sectionTabs } from '@/lib/nav';
import { PN_TAB, PN_TABS } from '@/styles/painel';
import { cn } from '@/lib/utils';

/** As telas da seção aberta, em abas no topo. São links: cada tela continua no seu endereço. */
export default function SectionTabs() {
  const pathname = usePathname();
  const tabs = sectionTabs(pathname);
  if (tabs.length === 0) return null;
  return (
    <nav className="mx-auto w-full max-w-[1360px] px-[clamp(16px,3vw,32px)] pt-3 print:hidden!" aria-label="Telas desta seção">
      <ul className={cn(PN_TABS, 'max-w-full overflow-x-auto [scrollbar-width:none]')}>
        {tabs.map((item) => {
          const active = isActivePath(item.href, pathname);
          return (
            <li key={item.id} className="flex-none">
              <Link
                href={item.href}
                className={cn(PN_TAB, 'whitespace-nowrap no-underline min-h-8', active && 'bg-accent text-on-accent hover:text-on-accent')}
                aria-current={active ? 'page' : undefined}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
