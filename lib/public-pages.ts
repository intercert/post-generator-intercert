/** Páginas abertas a quem não tem login: sem menu, sem barras e sem chamadas às rotas do painel. */
export const isPublicPage = (pathname: string): boolean => ['/aprovar/', '/c/', '/b/'].some((prefix) => pathname.startsWith(prefix));
