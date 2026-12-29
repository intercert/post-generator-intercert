'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Altura que sobra na janela a partir do topo do elemento, para a lista e a conversa caberem inteiras sem rolar a página. Mede de novo
 * quando a janela muda ou quando um aviso aparece acima.
 */
export function useFillHeight() {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [top, setTop] = useState(80);

  useEffect(() => {
    if (!node) return;
    const measure = () => setTop(Math.round(node.getBoundingClientRect().top + window.scrollY));
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [node]);

  const ref = useCallback((el: HTMLElement | null) => setNode(el), []);
  return { ref, height: `calc(100dvh - ${top}px - var(--nav-clearance) - env(safe-area-inset-bottom) - 12px)` };
}
