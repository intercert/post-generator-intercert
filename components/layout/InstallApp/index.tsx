'use client';

import { useState, useSyncExternalStore } from 'react';
import { installWay, type InstallWay } from '@/lib/install-app';

/** O evento do Chrome e do Edge que guarda a janela de instalar para quando a pessoa clicar. */
interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
}

// O evento pode chegar antes de a barra aparecer: fica guardado aqui, fora do componente.
let saved: InstallPrompt | null = null;
let done = false;
let dismissed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    saved = event as InstallPrompt;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    done = true;
    saved = null;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function dismiss() {
  dismissed = true;
  try {
    localStorage.setItem(DISMISSED_KEY, 'nao');
  } catch {
    // sem armazenamento: some só até recarregar
  }
  notify();
}

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === 'nao';
  } catch {
    return false;
  }
}

function currentWay(): InstallWay {
  // O "agora não" só existe no celular, onde o botão flutua sobre a página
  if ((dismissed || wasDismissed()) && window.matchMedia('(max-width: 639px)').matches) return 'nada';
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return installWay({ installed: done || standalone, canPrompt: saved !== null, userAgent: navigator.userAgent, touchPoints: navigator.maxTouchPoints });
}

const BUTTON =
  'inline-flex items-center gap-2 min-h-9 px-3 border border-line rounded-full bg-surface-high text-ink text-[0.8125rem] font-medium cursor-pointer whitespace-nowrap [transition:border-color_120ms] hover:border-accent-text sm:max-[899px]:justify-center sm:max-[899px]:size-11 sm:max-[899px]:p-0 max-sm:min-h-11 max-sm:shadow-(--shadow-float)';
/** No celular a barra de cima não tem espaço: o botão flutua logo acima da barra de baixo. Some com uma conversa aberta (`[data-conversation]`), para não cobrir o envio. */
const WRAP = 'max-sm:[body:has([data-conversation])_&]:hidden relative flex items-center gap-1 max-sm:fixed max-sm:right-3 max-sm:bottom-[calc(var(--nav-clearance)_+_env(safe-area-inset-bottom)_+_4px)]';
/** "Agora não", guardado no aparelho. */
const DISMISSED_KEY = 'post-generator:instalar-app:v1';

/** "Instalar app": um clique onde o navegador deixa; no iPhone, o passo a passo. Some depois de instalado. */
export default function InstallApp() {
  const way = useSyncExternalStore(subscribe, currentWay, () => 'nada' as const);
  const [help, setHelp] = useState(false);
  if (way === 'nada') return null;

  async function install() {
    if (way === 'ios') {
      setHelp((open) => !open);
      return;
    }
    const prompt = saved;
    // O navegador só deixa usar a janela uma vez; recusada, ele manda o evento de novo mais tarde
    saved = null;
    await prompt?.prompt();
    notify();
  }

  return (
    <div className={WRAP}>
      <button type="button" className={BUTTON} onClick={install} aria-label="Instalar o painel como aplicativo" aria-expanded={way === 'ios' ? help : undefined}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" />
        </svg>
        <span className="sm:max-[899px]:hidden">Instalar app</span>
      </button>
      <button type="button" className="sm:hidden size-11 border border-line rounded-full bg-surface-high text-muted cursor-pointer shadow-(--shadow-float)" onClick={dismiss} aria-label="Agora não">
        ×
      </button>
      {help && (
        <p role="status" className="absolute top-[calc(100%_+_8px)] right-0 max-sm:top-auto max-sm:bottom-[calc(100%_+_8px)] w-60 p-3 border border-line rounded-2xl bg-surface shadow-(--shadow-float) text-[0.8125rem] text-ink">
          No Safari, toque em <strong>Compartilhar</strong> e depois em <strong>Adicionar à Tela de Início</strong>.
        </p>
      )}
    </div>
  );
}
