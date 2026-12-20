'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { DEMO_MODE_KEY, parseDemoMode, serializeDemoMode } from '@/lib/demo';

// Lê e grava o modo de exemplo no navegador. No servidor vale o padrão (desligado), e a tela corrige na hidratação.

const CHANGE_EVENT = 'post-generator:demo-change';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** A escolha em memória, para quando o armazenamento está bloqueado. */
let fallback = false;

function read(): boolean {
  try {
    return parseDemoMode(localStorage.getItem(DEMO_MODE_KEY));
  } catch {
    return fallback;
  }
}

export function useDemoMode(): { demo: boolean; setDemo: (on: boolean) => void } {
  const demo = useSyncExternalStore(subscribe, read, () => false);

  const setDemo = useCallback((on: boolean) => {
    fallback = on;
    try {
      localStorage.setItem(DEMO_MODE_KEY, serializeDemoMode(on));
    } catch {
      // armazenamento bloqueado: a escolha vale só até recarregar
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return { demo, setDemo };
}
