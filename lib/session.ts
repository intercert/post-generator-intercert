'use client';

/** Encerra o login e recarrega a página inteira, para limpar os dados em memória da sessão anterior. */
export async function logout(): Promise<void> {
  await fetch('/api/login', { method: 'DELETE' }).catch(() => undefined);
  // Recarga completa de propósito: router.push manteria na memória os dados da sessão que saiu.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = '/login';
}
