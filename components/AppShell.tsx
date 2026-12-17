'use client';

import { usePathname } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import CommandPalette from '@/components/CommandPalette';
import ConnectionBanner from '@/components/ConnectionBanner';
import DataBanner from '@/components/DataBanner';
import Dock from '@/components/Dock';
import LocalDataMigration from '@/components/LocalDataMigration';
import TopBar from '@/components/TopBar';
import { screenForShortcut } from '@/lib/nav';

// A tela de login e a página pública de aprovação do cliente (/aprovar/<código>) ocupam a página inteira, sem barra, dock
// nem chamadas à API: quem as abre não tem login e não vê nada do painel.
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isLogin = pathname === '/login' || pathname.startsWith('/aprovar/');
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const goPending = useRef(0);

  // ⌘K (ou Ctrl K) abre e fecha a paleta de qualquer tela.
  useEffect(() => {
    if (isLogin) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    // "G depois uma letra" vai direto à tela (G P abre Posts). Não vale dentro de campos de texto.
    const onGo = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      if (target?.closest('dialog[open]')) return;
      const key = e.key.toLowerCase();
      if (goPending.current && Date.now() - goPending.current < 1200) {
        goPending.current = 0;
        const screen = screenForShortcut(key);
        if (screen) {
          e.preventDefault();
          router.push(screen.href);
        }
        return;
      }
      goPending.current = key === 'g' ? Date.now() : 0;
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('keydown', onGo);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('keydown', onGo);
    };
  }, [isLogin, router]);

  if (isLogin) return <>{children}</>;

  return (
    <div className="app">
      <TopBar onOpenPalette={() => setPaletteOpen(true)} />
      <div className="app-main">
        <ConnectionBanner />
        <DataBanner />
        <LocalDataMigration />
        {children}
      </div>
      <Dock />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
