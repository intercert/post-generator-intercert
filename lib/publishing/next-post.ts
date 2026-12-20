// Um resultado vira o próximo passo: os endereços que levam um post publicado para o Criar post (variação) ou para um
// pedido à agência, com o texto preenchido. Puro. Só abre a tela: o dono confere e clica para gerar ou pedir.

/** O tamanho que o Criar post aceita em ?tema= e ?objetivo=. */
const PARAM_MAX = 300;

export interface PublishedResult {
  /** 'Reel', 'Feed' ou 'Carrossel' (o rótulo ou o tipo). */
  kind: string;
  /** "12/12/2026". */
  date: string;
  /** A legenda publicada; quando a tela só tem o título, o título. */
  legenda: string;
}

const NO_CAPTION = /^(reel|post|carrossel) sem legenda$/i;

/** A legenda em uma linha só; vazia quando o post não tinha legenda (o nome genérico não vira tema). */
function captionOf(post: PublishedResult): string {
  const text = post.legenda.replace(/\s+/g, ' ').trim();
  return NO_CAPTION.test(text) ? '' : text;
}

function themeOf(post: PublishedResult): string {
  const first = post.legenda.split('\n').find((line) => line.trim())?.trim() ?? '';
  return (captionOf(post) ? first : '').replace(/…$/, '').slice(0, PARAM_MAX);
}

const formatOf = (kind: string): 'reel' | 'carrossel' | 'feed' => {
  const k = kind.toLowerCase();
  return k === 'reel' || k === 'carrossel' ? k : 'feed';
};

const nameOf = (kind: string): string => ({ reel: 'reel', carrossel: 'carrossel', feed: 'post' })[formatOf(kind)];

function briefOf(start: string, post: PublishedResult): string {
  const caption = captionOf(post);
  return `${start} ${nameOf(post.kind)} publicado em ${post.date}${caption ? `, sem repetir o texto: ${caption}` : '.'}`.slice(0, PARAM_MAX);
}

/** O Criar post com o tema e o direcionamento do post que deu origem. */
export function variationHref(post: PublishedResult): string {
  const query = new URLSearchParams();
  const tema = themeOf(post);
  if (tema) query.set('tema', tema);
  query.set('objetivo', briefOf('Faça uma variação do', post));
  return `/?${query.toString()}`;
}

/** O Criar post com o assunto de uma ação sugerida pelo Analista. */
export function createFromActionHref(action: { titulo: string; objetivo: string }): string {
  const query = new URLSearchParams({ tema: action.titulo.slice(0, PARAM_MAX), objetivo: action.objetivo.slice(0, PARAM_MAX) });
  return `/?${query.toString()}`;
}

/** A tela Pedidos com o objetivo e o formato preenchidos, para planejar a continuação. */
export function followUpOrderHref(post: PublishedResult): string {
  const query = new URLSearchParams({ objetivo: briefOf('Dar continuidade ao', post), formato: formatOf(post.kind) });
  return `/pedidos?${query.toString()}`;
}
