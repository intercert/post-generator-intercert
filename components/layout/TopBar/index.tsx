'use client';

import NotificationBell from '@/components/layout/NotificationBell';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import ClientSwitcher from '@/components/layout/ClientSwitcher';
import ConnectionPill from '@/components/layout/ConnectionPill';
import InstallApp from '@/components/layout/InstallApp';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { ICON_LOGOUT, ICON_SPARKLE } from '@/components/ui/NavIcons';
import { logout } from '@/lib/session';
import { useBrand } from '@/hooks/use-brand';
import type { TopBarProps } from './types';

/**
 * Barra superior. O `z-20` mantém os menus dela (conta e clientes) acima do conteúdo da página.
 * Na impressão do relatório (`.rp-doc`) ela some.
 * Com a gaveta de detalhe (`[data-drawer]`, 380 px à direita a partir de 1100 px) aberta, a barra encolhe para os botões não ficarem embaixo dela.
 */
const HEADER =
  'relative z-20 flex items-center gap-4 max-w-[1360px] mx-auto pt-5 pb-4 px-[clamp(16px,3vw,32px)] [@media(max-width:899px)]:gap-2.5 print:[body:has(.rp-doc)_&]:hidden! min-[1100px]:[body:has([data-drawer])_&]:ml-0 min-[1100px]:[body:has([data-drawer])_&]:mr-[380px]';
const BRAND =
  'flex items-center gap-3 min-w-0 px-3 py-2 rounded-full text-ink no-underline [transition:background-color_120ms_ease-out] hover:bg-surface-high [@media(max-width:899px)]:flex-none [@media(max-width:899px)]:px-1';
/** Campo que abre a paleta: no celular vira só o ícone (44 px). */
const COMMAND_FIELD =
  'flex flex-auto items-center gap-2.5 max-w-[448px] min-h-10 mx-auto pl-3.5 pr-2.5 border border-line rounded-full bg-surface-high text-muted text-[0.875rem] cursor-pointer [transition:border-color_120ms,color_120ms] hover:border-accent-text hover:text-ink [@media(max-width:899px)]:flex-none [@media(max-width:899px)]:justify-center [@media(max-width:899px)]:w-11 [@media(max-width:899px)]:min-h-11 [@media(max-width:899px)]:ml-auto [@media(max-width:899px)]:mr-0 [@media(max-width:899px)]:p-0';
const AVATAR =
  'grid place-items-center size-9 border border-line rounded-full bg-surface-high text-ink font-mono text-[0.75rem] font-semibold cursor-pointer [transition:color_120ms,border-color_120ms] hover:border-line-strong [@media(max-width:899px)]:size-11';
const MENU_ITEM =
  'flex items-center gap-2.5 w-full px-3 py-[9px] rounded-[10px] bg-transparent text-muted font-medium cursor-pointer hover:bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] hover:text-danger';

const noopSubscribe = () => () => {};

/** Barra superior: empresa, campo de comando, conexão do Instagram, tema e avatar com a saída. */
export default function TopBar({ onOpenPalette }: TopBarProps) {
  const brand = useBrand();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const initial = brand.nome.trim().charAt(0).toUpperCase() || '?';
  // No servidor não há navegador: o texto do atalho começa em Ctrl K e troca no cliente, sem divergir na hidratação.
  const isMac = useSyncExternalStore(noopSubscribe, () => /Mac|iPhone|iPad/.test(navigator.platform), () => false);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key === 'Escape') setMenuOpen(false);
      } else if (!menuRef.current?.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menuOpen]);

  return (
    <header className={HEADER}>
      <div className="flex items-center gap-1 min-w-0">
        <Link href="/inicio" className={BRAND} aria-label={`${brand.nome}: início`}>
          {brand.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="block max-w-[150px] max-h-[30px] object-contain [@media(max-width:640px)]:max-w-[64px]" src={brand.logo} alt={brand.nome} />
          ) : (
            <span className="grid flex-none place-items-center size-8 rounded-lg bg-brand text-on-brand font-display font-bold" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <rect x="2" y="2" width="5" height="5" rx="1.2" fill="currentColor" />
                <rect x="9" y="2" width="5" height="5" rx="1.2" fill="currentColor" fillOpacity="0.5" />
                <rect x="2" y="9" width="5" height="5" rx="1.2" fill="currentColor" fillOpacity="0.5" />
                <rect x="9" y="9" width="5" height="5" rx="1.2" fill="var(--pop)" />
              </svg>
            </span>
          )}
        </Link>
        <ClientSwitcher fallbackName={brand.nome} />
      </div>

      <button type="button" className={COMMAND_FIELD} onClick={onOpenPalette} aria-label="Abrir a paleta de comandos" aria-keyshortcuts="Meta+K Control+K">
        <span className="inline-flex flex-none text-accent-text" aria-hidden="true">
          {ICON_SPARKLE}
        </span>
        <span className="flex-1 text-left [@media(max-width:899px)]:hidden">Pedir ou buscar…</span>
        <kbd className="[@media(max-width:899px)]:hidden!">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>

      <div className="flex flex-none items-center gap-2.5 [@media(max-width:899px)]:gap-1.5">
        <InstallApp />
        <ConnectionPill />
        <NotificationBell />
        <ThemeToggle />
        <div className="relative" ref={menuRef}>
          <button type="button" className={AVATAR} onClick={() => setMenuOpen((open) => !open)} aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Menu da conta">
            {initial}
          </button>
          {menuOpen && (
            <div className="absolute top-[calc(100%_+_8px)] right-0 min-w-40 p-1.5 border border-line rounded-2xl bg-surface shadow-(--shadow-float)" role="menu">
              <button type="button" role="menuitem" className={MENU_ITEM} onClick={logout}>
                {ICON_LOGOUT}
                <span>Sair</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
