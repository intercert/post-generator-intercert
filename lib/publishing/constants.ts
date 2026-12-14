// Constantes de publicação que a tela e o servidor usam. Sem imports de servidor: pode ir para o navegador.

/** Formatos de feed do Instagram. Story, carrossel e reels ficam fora desta entrega. */
export const PUBLISHABLE_FORMATS: readonly string[] = ['instagram-feed-quadrado', 'instagram-feed-retrato'];

/** Limite de caracteres da legenda do Instagram (os formatos de feed já usam o mesmo número). */
export const CAPTION_LIMIT = 2200;
