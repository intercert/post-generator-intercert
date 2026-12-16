// Telas e atalhos do painel: o dock e a paleta ⌘K leem a mesma lista. Funções puras, sem tela nem rede.

export interface NavItem {
  id: string;
  href: string;
  label: string;
  /** Palavras extras que a paleta aceita na busca. */
  keywords: string[];
  /** Ação principal do dock (botão azul), separada das demais por um divisor. */
  create?: boolean;
}

/** Uma entrada por tela que existe. As telas novas entram aqui junto com a história que as cria. */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'posts', href: '/posts', label: 'Posts', keywords: ['insights', 'numeros', 'alcance', 'metricas', 'publicados'] },
  { id: 'criar', href: '/', label: 'Criar post', keywords: ['novo', 'gerar', 'publicar', 'inicio'], create: true },
  { id: 'calendario', href: '/calendario', label: 'Calendário', keywords: ['datas', 'agenda', 'mes', 'pendentes'] },
  { id: 'marca', href: '/marca', label: 'Identidade', keywords: ['marca', 'cores', 'logo', 'visual'] }
];

/** A conexão do Instagram abre pela pílula da barra superior, não pelo dock. */
export const CONNECTION_ITEM: NavItem = {
  id: 'instagram',
  href: '/instagram',
  label: 'Conexão do Instagram',
  keywords: ['conta', 'token', 'conectar', 'reconectar']
};

export type CommandAction = 'tema' | 'sair';

export interface Command {
  id: string;
  label: string;
  group: 'Telas' | 'Atalhos';
  /** Tela de destino, quando o comando é uma ida. */
  href?: string;
  /** Ação, quando o comando não é uma ida. */
  action?: CommandAction;
  keywords: string[];
}

export function buildCommands(): Command[] {
  const screens: Command[] = [...NAV_ITEMS, CONNECTION_ITEM].map((item) => ({
    id: item.id,
    label: item.label,
    group: 'Telas',
    href: item.href,
    keywords: item.keywords
  }));
  return [
    ...screens,
    { id: 'tema', label: 'Trocar tema', group: 'Atalhos', action: 'tema', keywords: ['escuro', 'claro', 'cores', 'aparencia'] },
    { id: 'sair', label: 'Sair', group: 'Atalhos', action: 'sair', keywords: ['logout', 'encerrar', 'desconectar'] }
  ];
}

/** Minúsculas e sem acento, para "calend" achar "Calendário". */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** Filtra pelo texto digitado: cada palavra digitada precisa aparecer no nome ou nas palavras-chave. */
export function filterCommands(commands: readonly Command[], query: string): Command[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...commands];
  return commands.filter((command) => {
    const haystack = normalizeText(`${command.label} ${command.keywords.join(' ')}`);
    return words.every((word) => haystack.includes(word));
  });
}

/** A tela aberta é a de href igual ou, para as demais, a que contém o caminho. A raiz só vale para "/". */
export function isActivePath(href: string, pathname: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Próxima posição na lista da paleta, voltando ao começo e ao fim. */
export function moveIndex(current: number, delta: 1 | -1, length: number): number {
  if (length <= 0) return 0;
  return (current + delta + length) % length;
}
