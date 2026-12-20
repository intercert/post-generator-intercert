'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { parseThemeMode, THEME_MODE_KEY, toggledTheme, type ThemeMode } from '@/lib/theme';

// O tema mora no atributo data-theme da página (o script do <head> o põe antes da primeira pintura).
// Este hook lê esse atributo, troca o valor e guarda a escolha da pessoa no navegador.

const CHANGE_EVENT = 'post-generator:theme-change';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

function readMode(): ThemeMode {
  return parseThemeMode(document.documentElement.dataset.theme);
}

export function useTheme(): { mode: ThemeMode; toggle: () => void } {
  const mode = useSyncExternalStore(subscribe, readMode, () => 'dark' as ThemeMode);

  const toggle = useCallback(() => {
    const next = toggledTheme(readMode());
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_MODE_KEY, next);
    } catch {
      // armazenamento bloqueado: a escolha vale só até recarregar
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { mode, toggle };
}
