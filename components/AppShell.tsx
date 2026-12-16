'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import CommandPalette from '@/components/CommandPalette';
import DataBanner from '@/components/DataBanner';
import Dock from '@/components/Dock';
import LocalDataMigration from '@/components/LocalDataMigration';
import TopBar from '@/components/TopBar';

// A tela de login ocupa a página inteira, sem barra, dock nem chamadas à API.
export default function AppShell({ children }: { children: ReactNode }) {
  const isLogin = usePathname() === '/login';
  const [paletteOpen, setPaletteOpen] = useState(false);

  // ⌘K (ou Ctrl K) abre e fecha a paleta de qualquer tela.
  useEffect(() => {
    if (isLogin) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isLogin]);

  if (isLogin) return <>{children}</>;

  return (
    <div className="app">
      <TopBar onOpenPalette={() => setPaletteOpen(true)} />
      <div className="app-main">
        <DataBanner />
        <LocalDataMigration />
        {children}
      </div>
      <Dock />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
