'use client';

import { useTheme } from '@/hooks/use-theme';
import { ICON_MOON, ICON_SUN } from '@/components/ui/NavIcons';

export default function ThemeToggle() {
  const { mode, toggle } = useTheme();
  const toLight = mode === 'dark';
  return (
    <button type="button" className="grid place-items-center size-9 border border-line rounded-full bg-surface text-muted cursor-pointer [transition:color_120ms,border-color_120ms] hover:border-line-strong hover:text-ink [@media(max-width:899px)]:size-11" onClick={toggle} aria-label={toLight ? 'Usar tema claro' : 'Usar tema escuro'} title={toLight ? 'Tema claro' : 'Tema escuro'}>
      {toLight ? ICON_SUN : ICON_MOON}
    </button>
  );
}
