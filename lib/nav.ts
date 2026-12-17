// Telas e atalhos do painel: o dock e a paleta ⌘K leem a mesma lista. Funções puras, sem tela nem rede.

export interface NavItem {
  id: string;
  href: string;
  label: string;
  /** Palavras extras que a paleta aceita na busca. */
  keywords: string[];
  /** Ação principal do dock (botão azul), separada das demais por um divisor. */
  create?: boolean;
  /** Letra do atalho "G depois letra" que abre a tela. */
  shortcut?: string;
}

/** Uma entrada por tela que existe. As telas novas entram aqui junto com a história que as cria. */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'visao-geral', href: '/visao-geral', label: 'Visão geral', shortcut: 'v', keywords: ['inicio', 'resumo', 'conta', 'periodo', 'seguidores', 'crescimento'] },
  { id: 'posts', href: '/posts', label: 'Posts', shortcut: 'p', keywords: ['insights', 'numeros', 'alcance', 'metricas', 'publicados', 'reels'] },
  { id: 'stories', href: '/stories', label: 'Stories', shortcut: 's', keywords: ['story', 'enquete', 'retencao'] },
  { id: 'publico', href: '/publico', label: 'Público', shortcut: 'u', keywords: ['audiencia', 'idade', 'cidade', 'genero', 'horarios', 'seguidores'] },
  { id: 'relatorios', href: '/relatorios', label: 'Relatórios', shortcut: 'r', keywords: ['relatorio', 'exportar', 'csv', 'pdf', 'mensal'] },
  { id: 'criar', href: '/', label: 'Criar post', shortcut: 'n', keywords: ['novo', 'gerar', 'publicar', 'inicio'], create: true },
  { id: 'calendario', href: '/calendario', label: 'Calendário', shortcut: 'c', keywords: ['datas', 'agenda', 'mes', 'pendentes'] },
  { id: 'pedidos', href: '/pedidos', label: 'Pedidos', shortcut: 'e', keywords: ['briefing', 'pedir', 'agencia', 'agentes', 'tarefa', 'conversa'] },
  { id: 'aprovacoes', href: '/aprovacoes', label: 'Aprovações', shortcut: 'a', keywords: ['aprovar', 'caixa', 'pendentes', 'rascunhos', 'autonomia', 'recusar'] },
  { id: 'funil', href: '/funil', label: 'Funil', shortcut: 'f', keywords: ['funil', 'jornada', 'vendas', 'leads', 'captar', 'etapas', 'atracao', 'conversao', 'estrategia'] },
  { id: 'equipe', href: '/equipe', label: 'Equipe', shortcut: 'q', keywords: ['agentes', 'estrategista', 'redator', 'revisor', 'analista', 'custo por agente'] },
  { id: 'marca', href: '/marca', label: 'Identidade', shortcut: 'i', keywords: ['marca', 'cores', 'logo', 'visual'] },
  { id: 'clientes', href: '/clientes', label: 'Clientes', shortcut: 'l', keywords: ['cliente', 'empresa', 'empresas', 'trocar', 'ficha', 'novo cliente', 'agencia', 'contas'] },
  // "G depois U" já é do Público; Custos usa a letra "o" de "custos"
  { id: 'custos', href: '/custos', label: 'Custos', shortcut: 'o', keywords: ['ia', 'gasto', 'preco', 'tokens', 'teto', 'orcamento', 'provedor', 'dolar'] }
];

/** A conexão do Instagram abre pela pílula da barra superior, não pelo dock. */
export const CONNECTION_ITEM: NavItem = {
  id: 'instagram',
  href: '/instagram',
  label: 'Conexão do Instagram',
  keywords: ['conta', 'token', 'conectar', 'reconectar']
};

export type CommandAction = 'tema' | 'sair' | 'exemplo';

export interface Command {
  id: string;
  label: string;
  group: 'Telas' | 'Atalhos';
  /** Tela de destino, quando o comando é uma ida. */
  href?: string;
  /** Dica do atalho, como "G depois P". */
  hint?: string;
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
    hint: item.shortcut ? `G depois ${item.shortcut.toUpperCase()}` : undefined,
    keywords: item.keywords
  }));
  return [
    ...screens,
    { id: 'tema', label: 'Trocar tema', group: 'Atalhos', action: 'tema', keywords: ['escuro', 'claro', 'cores', 'aparencia'] },
    { id: 'exemplo', label: 'Ligar ou desligar os dados de exemplo', group: 'Atalhos', action: 'exemplo', keywords: ['demo', 'mock', 'fake', 'falsos', 'teste'] },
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

/** Tela do atalho "G depois letra", ou undefined quando a letra não tem tela. */
export function screenForShortcut(letter: string): NavItem | undefined {
  const key = letter.toLowerCase();
  return NAV_ITEMS.find((item) => item.shortcut === key);
}
