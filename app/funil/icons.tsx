import type { ReactNode } from 'react';
import type { PieceKind } from '@/lib/agents/funnel-types';

// Ícones em SVG próprio (traço de 1,8), um por tipo de peça, no mesmo estilo de components/nav-icons.tsx.

function icon(children: ReactNode, size = 18) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export const PIECE_ICONS: Record<PieceKind, ReactNode> = {
  feed: icon(
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <circle cx="9" cy="9.5" r="1.5" />
      <path d="m5 17 4.5-4.5 3.5 3.5 2.5-2.5L20 16" />
    </>
  ),
  carrossel: icon(
    <>
      <rect x="7" y="5" width="12" height="14" rx="2.5" />
      <path d="M4 8v8M21 8v8" />
    </>
  ),
  reel: icon(
    <>
      <rect x="6" y="3" width="12" height="18" rx="3" />
      <path d="m10.5 9.5 4 2.5-4 2.5z" />
    </>
  ),
  story: icon(
    <>
      <circle cx="12" cy="12" r="8" strokeDasharray="3 2.4" />
      <circle cx="12" cy="12" r="3.2" />
    </>
  ),
  isca: icon(
    <>
      <path d="M12 4v10m0 0-3.5-3.5M12 14l3.5-3.5" />
      <path d="M5 16v2.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V16" />
    </>
  ),
  mensagem: icon(
    <>
      <path d="M5 5h14a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 16h-7l-4.5 3.5V16H5a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 5 5z" />
      <path d="M8 9.5h8M8 12.5h5" />
    </>
  ),
  pagina: icon(
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <path d="M3.5 9h17M7 6.75h.01M10 6.75h.01M7.5 13h9M7.5 16h5" />
    </>
  )
};

export const ICON_PLUS = icon(<path d="M12 5v14M5 12h14" />, 16);
export const ICON_COPY = icon(
  <>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
    <path d="M15.5 8.5v-1A2.5 2.5 0 0 0 13 5H7.5A2.5 2.5 0 0 0 5 7.5V13a2.5 2.5 0 0 0 2.5 2.5h1" />
  </>,
  16
);
export const ICON_CHECK = icon(<path d="m5 12.5 4.5 4.5L19 7.5" />, 16);
export const ICON_FUNNEL = icon(<path d="M3.5 5h17l-6.5 7.5V19l-4 1.5v-8z" />, 22);
