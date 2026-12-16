'use client';

import { useTheme } from '@/lib/use-theme';
import { ICON_MOON, ICON_SUN } from '@/components/nav-icons';

export default function ThemeToggle() {
  const { mode, toggle } = useTheme();
  const toLight = mode === 'dark';
  return (
    <button type="button" className="topbar-icon" onClick={toggle} aria-label={toLight ? 'Usar tema claro' : 'Usar tema escuro'} title={toLight ? 'Tema claro' : 'Tema escuro'}>
      {toLight ? ICON_SUN : ICON_MOON}
    </button>
  );
}
