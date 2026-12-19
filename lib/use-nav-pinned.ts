'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { NAV_PINNED_KEY } from './nav';

// A preferência mora em <html data-nav="fixa">, marcado pelo script do <head> antes da primeira pintura: a largura
// da barra sai só do CSS e não pisca na hidratação. O React só precisa saber o estado do botão.

const CHANGE_EVENT = 'post-generator:nav-change';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

const read = () => document.documentElement.dataset.nav === 'fixa';

export function useNavPinned(): { pinned: boolean; toggle: () => void } {
  const pinned = useSyncExternalStore(subscribe, read, () => false);

  const toggle = useCallback(() => {
    const next = !read();
    if (next) document.documentElement.dataset.nav = 'fixa';
    else delete document.documentElement.dataset.nav;
    try {
      localStorage.setItem(NAV_PINNED_KEY, next ? '1' : '0');
    } catch {
      // armazenamento bloqueado: a escolha vale só até recarregar
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { pinned, toggle };
}
