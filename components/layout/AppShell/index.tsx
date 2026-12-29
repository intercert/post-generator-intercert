'use client';

import ConfirmHost from '@/components/ui/ConfirmDialog';
import { usePathname } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import CommandPalette from '@/components/layout/CommandPalette';
import ConnectionBanner from '@/components/ui/ConnectionBanner';
import DataBanner from '@/components/ui/DataBanner';
import LocalDataMigration from '@/components/layout/LocalDataMigration';
import MobileNav from '@/components/layout/MobileNav';
import SectionTabs from '@/components/layout/SectionTabs';
import Sidebar from '@/components/layout/Sidebar';
import TopBar from '@/components/layout/TopBar';
import { screenForShortcut } from '@/lib/nav';
import { isPublicPage } from '@/lib/public-pages';
import type { AppShellProps } from './types';

/**
 * A casca: o brilho da marca no fundo (::before fixo), a barra lateral e a coluna com a barra de cima e o conteúdo.
 * No celular a lateral dá lugar à barra de baixo. Na impressão do relatório (`.rp-doc`) o brilho some.
 */
const APP =
  "min-h-screen before:content-[''] before:fixed before:inset-0 before:z-0 before:pointer-events-none before:bg-[radial-gradient(60%_45%_at_50%_8%,color-mix(in_srgb,var(--brand)_11%,transparent)_0%,transparent_100%)] print:[body:has(.rp-doc)_&]:before:hidden!";
/** A folga de baixo só existe no celular, onde a barra de navegação flutua sobre a página. */
const APP_MAIN = 'relative z-1 min-w-0 pb-[calc(var(--nav-clearance)_+_env(safe-area-inset-bottom))] outline-none!';
/** Primeiro item do teclado: pula o menu e vai ao conteúdo. */
const SKIP =
  'sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4! focus:py-2! focus:rounded-full focus:bg-accent focus:text-on-accent focus:font-semibold print:hidden!';

// A tela de login e as páginas públicas (/aprovar, /c e /b, `lib/public-pages.ts`) ocupam a página inteira, sem barras, menu
// nem chamadas à API: quem as abre não tem login e não vê nada do painel.
export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const isLogin = pathname === '/login' || isPublicPage(pathname);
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
    <div className={APP}>
      <a href="#conteudo" className={SKIP}>
        Pular para o conteúdo
      </a>
      <div className="flex">
        <Sidebar />
        <div className="flex-1 min-w-0">
          <TopBar onOpenPalette={() => setPaletteOpen(true)} />
          <div id="conteudo" tabIndex={-1} className={APP_MAIN}>
            <ConnectionBanner />
            <DataBanner />
            <LocalDataMigration />
            <SectionTabs />
            {children}
          </div>
        </div>
      </div>
      <MobileNav />
      <ConfirmHost />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
