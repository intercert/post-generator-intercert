'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import ConnectionPill from '@/components/ConnectionPill';
import ThemeToggle from '@/components/ThemeToggle';
import { ICON_LOGOUT, ICON_SEARCH } from '@/components/nav-icons';
import { logout } from '@/lib/session';
import { useBrand } from '@/lib/use-brand';

const noopSubscribe = () => () => {};

/** Barra superior: empresa, campo de comando, conexão do Instagram, tema e avatar com a saída. */
export default function TopBar({ onOpenPalette }: { onOpenPalette: () => void }) {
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
    <header className="topbar">
      <Link href="/" className="topbar-brand" aria-label={`${brand.nome}: criar post`}>
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="topbar-logo" src={brand.logo} alt={brand.nome} />
        ) : (
          <>
            <span className="topbar-mark" aria-hidden="true">
              {initial}
            </span>
            <span>
              <strong>{brand.nome}</strong>
              <small>Painel de marketing</small>
            </span>
          </>
        )}
      </Link>

      <button type="button" className="command-field" onClick={onOpenPalette} aria-label="Abrir a paleta de comandos" aria-keyshortcuts="Meta+K Control+K">
        {ICON_SEARCH}
        <span>Buscar ou ir para…</span>
        <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>

      <div className="topbar-end">
        <ConnectionPill />
        <ThemeToggle />
        <div className="avatar-wrap" ref={menuRef}>
          <button type="button" className="avatar" onClick={() => setMenuOpen((open) => !open)} aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Menu da conta">
            {initial}
          </button>
          {menuOpen && (
            <div className="avatar-menu" role="menu">
              <button type="button" role="menuitem" onClick={logout}>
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
