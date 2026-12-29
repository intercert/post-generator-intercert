import type { ReactNode } from 'react';
import type { NavGroup } from '@/lib/nav';

// Ícones em SVG próprio (traço de 1,8), sem fonte de ícones nem CDN.

function icon(children: ReactNode, size = 20) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const NAV_ICONS: Record<string, ReactNode> = {
  produtos: icon(
    <>
      <path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z" />
      <path d="M4 7l8 4 8-4M12 11v10" />
    </>
  ),
  'visao-geral': icon(
    <>
      <rect x="3" y="3" width="8" height="10" rx="2" />
      <rect x="13" y="3" width="8" height="6" rx="2" />
      <rect x="3" y="15" width="8" height="6" rx="2" />
      <rect x="13" y="11" width="8" height="10" rx="2" />
    </>
  ),
  posts: icon(
    <>
      <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
      <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
      <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" />
    </>
  ),
  stories: icon(
    <>
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <path d="M3.5 7v10M20.5 7v10" />
    </>
  ),
  publico: icon(
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <path d="M16 5.2a3.2 3.2 0 0 1 0 5.6M18 14.8c1.8.7 3 2.4 3 5.2" />
    </>
  ),
  relatorios: icon(<path d="M5 20v-7M12 20V5M19 20v-10M3 20h18" />),
  criar: icon(<path d="M12 5v14M5 12h14" />),
  calendario: icon(
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  marca: icon(
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.8 0-1.4-1-1.6-1-2.7 0-.9.7-1.5 1.6-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z" />
      <circle cx="7.5" cy="11" r=".9" />
      <circle cx="10.5" cy="7.2" r=".9" />
      <circle cx="15" cy="7.8" r=".9" />
    </>
  ),
  custos: icon(
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.4.7-2.4 1.8 0 2.5 5 1.2 5 3.8 0 1.1-1.1 1.9-2.6 1.9-1.2 0-2.1-.5-2.7-1.4M12 6.5V8M12 16v1.5" />
    </>
  ),
  pedidos: icon(
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5v-8z" />
      <path d="M8 8h8M8 11.5h5" />
    </>
  ),
  aprovacoes: icon(
    <>
      <rect x="4" y="3.5" width="16" height="17" rx="3" />
      <path d="M8.5 12.2l2.5 2.5 4.5-5" />
    </>
  ),
  caixa: icon(
    <>
      <path d="M4 13.5l2.2-8A2 2 0 0 1 8.1 4h7.8a2 2 0 0 1 1.9 1.5l2.2 8V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.5z" />
      <path d="M4 13.5h5l1.5 2.5h3l1.5-2.5h5" />
    </>
  ),
  leads: icon(
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19c0-3.2 2.5-5.2 5.5-5.2s5.5 2 5.5 5.2M17 8.5l1.6 1.6 3-3.2" />
    </>
  ),
  'leads-crm': icon(
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 9h8M8 12.5h8M8 16h5" />
    </>
  ),
  funil: icon(
    <>
      <path d="M4 4.5h16l-6 7.2V19l-4 1.5v-8.8L4 4.5z" />
    </>
  ),
  pipelines: icon(
    <>
      <rect x="3" y="4" width="7" height="6" rx="1.5" />
      <rect x="14" y="14" width="7" height="6" rx="1.5" />
      <path d="M10 7h4a3.5 3.5 0 0 1 3.5 3.5V14M14.8 11.5l2.7 2.7 2.7-2.7" />
    </>
  ),
  anuncios: icon(
    <>
      <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
    </>
  ),
  trafego: icon(
    <>
      <path d="M4 10v4h3l8 5V5l-8 5H4z" />
      <path d="M18.5 9.5a4 4 0 0 1 0 5" />
    </>
  ),
  estrategia: icon(
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r=".9" />
    </>
  ),
  negocio: icon(
    <>
      <path d="M4 10v10h16V10" />
      <path d="M3 10l2-6h14l2 6H3zM10 20v-6h4v6" />
    </>
  ),
  roteiros: icon(
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M10 9l5 3-5 3V9z" />
    </>
  ),
  campanha: icon(
    <>
      <path d="M4 10v4h3l8 4V6l-8 4H4z" />
      <path d="M18 9.5a4 4 0 010 5" />
    </>
  ),
  pesquisa: icon(
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2M8.5 13v-2M11 13V8.5M13.5 13v-3" />
    </>
  ),
  equipe: icon(
    <>
      <circle cx="12" cy="8" r="3.2" />
      <path d="M5.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" />
      <circle cx="4.5" cy="10" r="1.8" />
      <circle cx="19.5" cy="10" r="1.8" />
    </>
  ),
  clientes: icon(
    <>
      <rect x="3.5" y="4" width="17" height="16" rx="3" />
      <circle cx="9.5" cy="10.5" r="2.2" />
      <path d="M5.8 17c.4-1.8 1.8-2.8 3.7-2.8s3.3 1 3.7 2.8M15 9.5h3M15 13h3" />
    </>
  ),
  instagram: icon(
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17" cy="7" r=".6" />
    </>
  )
};

export const ICON_SPARKLE = icon(<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM18.5 16.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z" />, 16);

export const ICON_MORE = icon(
  <>
    <circle cx="5" cy="12" r="1.2" />
    <circle cx="12" cy="12" r="1.2" />
    <circle cx="19" cy="12" r="1.2" />
  </>
);

export const ICON_UNFOLD = icon(<path d="M8 9l4-4 4 4M8 15l4 4 4-4" />, 16);

export const ICON_ARROW = icon(<path d="M5 12h14M13 6l6 6-6 6" />, 16);

export const ICON_CALENDAR_SMALL = icon(
  <>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </>,
  14
);

export const ICON_GLOBE = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
  </>,
  14
);

export const ICON_SEARCH = icon(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </>,
  18
);

export const ICON_SUN = icon(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
  </>,
  18
);

export const ICON_MOON = icon(<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />, 18);

export const ICON_LOGOUT = icon(<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 8l4 4-4 4M20 12H9" />, 18);

/** Um ícone por seção do menu. */
export const GROUP_ICONS: Record<NavGroup, ReactNode> = {
  Criar: NAV_ICONS.criar,
  Produtos: NAV_ICONS.produtos,
  Campanhas: NAV_ICONS.campanha,
  Aprovações: NAV_ICONS.aprovacoes,
  Calendário: NAV_ICONS.calendario,
  Conversas: NAV_ICONS.pedidos,
  Leads: NAV_ICONS.leads,
  Resultados: icon(<path d="m3 17 6-6 4 4 8-8M15 7h6v6" />),
  Ajustes: icon(
    <>
      <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="8" cy="17" r="2" />
    </>
  )
};
