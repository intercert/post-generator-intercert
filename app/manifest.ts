import type { MetadataRoute } from 'next';

// O manifesto que deixa instalar o painel como aplicativo (celular e computador). Os atalhos aparecem ao segurar o ícone
// no celular ou clicar nele com o botão direito. Fica fora do login (proxy.ts): o navegador o busca sem o cookie.
export default function manifest(): MetadataRoute.Manifest {
  const icon = { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' };
  return {
    id: '/',
    name: 'InterCert Studio',
    short_name: 'Studio',
    description: 'Sua agência de marketing, com IA.',
    lang: 'pt-BR',
    start_url: '/inicio',
    scope: '/',
    display: 'standalone',
    background_color: '#0a0a0b',
    theme_color: '#0a0a0b',
    icons: [
      icon,
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ],
    shortcuts: [
      { name: 'Criar post', url: '/', icons: [icon] },
      { name: 'Aprovações', url: '/aprovacoes', icons: [icon] },
      { name: 'Calendário', url: '/calendario', icons: [icon] },
      { name: 'Resultados', url: '/visao-geral', icons: [icon] }
    ]
  };
}
