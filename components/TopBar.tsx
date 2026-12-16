'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import ConnectionPill from '@/components/ConnectionPill';
import ThemeToggle from '@/components/ThemeToggle';
import { ICON_LOGOUT, ICON_SPARKLE, ICON_UNFOLD } from '@/components/nav-icons';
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
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <rect x="2" y="2" width="5" height="5" rx="1.2" fill="currentColor" />
                <rect x="9" y="2" width="5" height="5" rx="1.2" fill="currentColor" fillOpacity="0.5" />
                <rect x="2" y="9" width="5" height="5" rx="1.2" fill="currentColor" fillOpacity="0.5" />
                <rect x="9" y="9" width="5" height="5" rx="1.2" fill="var(--pop)" />
              </svg>
            </span>
            <span className="topbar-names">
              <strong>{brand.nome}</strong>
              <small>Painel de marketing</small>
            </span>
            <span className="topbar-unfold" aria-hidden="true" title="A troca de empresa chega com o multiempresa">
              {ICON_UNFOLD}
            </span>
          </>
        )}
      </Link>

      <button type="button" className="command-field" onClick={onOpenPalette} aria-label="Abrir a paleta de comandos" aria-keyshortcuts="Meta+K Control+K">
        <span className="command-spark" aria-hidden="true">
          {ICON_SPARKLE}
        </span>
        <span>Pedir ou buscar…</span>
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
