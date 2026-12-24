// Que caminho de instalação oferecer. Puro, sem navegador: a tela passa o que sabe.

/**
 * `pedido`: o navegador deixa abrir a janela de instalar (Chrome, Edge, Android).
 * `ios`: iPhone e iPad não têm essa janela; a tela ensina o caminho pelo botão Compartilhar.
 * `nada`: já está instalado ou o navegador não instala.
 */
export type InstallWay = 'pedido' | 'ios' | 'nada';

export function installWay({ installed, canPrompt, userAgent, touchPoints }: { installed: boolean; canPrompt: boolean; userAgent: string; touchPoints: number }): InstallWay {
  if (installed) return 'nada';
  if (canPrompt) return 'pedido';
  // O iPad se apresenta como Mac; o toque é o que o diferencia
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
  return ios ? 'ios' : 'nada';
}
