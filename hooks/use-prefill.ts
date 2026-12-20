'use client';

import { useState, useSyncExternalStore } from 'react';

function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener);
  return () => window.removeEventListener('popstate', listener);
}

/**
 * Preenche um formulário com o que veio no endereço, uma vez por endereço: depois o dono edita à vontade. Só preenche,
 * nunca envia. Numa navegação interna o endereço pode chegar depois do primeiro desenho, por isso não é o estado inicial.
 */
export function usePrefill<T>(read: (params: URLSearchParams) => T | null, apply: (value: T) => void) {
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => '');
  const [seen, setSeen] = useState('');
  if (search === seen) return;
  setSeen(search);
  const value = read(new URLSearchParams(search));
  if (value) apply(value);
}
