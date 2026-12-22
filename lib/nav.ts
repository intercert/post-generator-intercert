// Telas e atalhos do painel: a navegação (lateral e do celular) e a paleta ⌘K leem a mesma lista. Funções puras, sem tela nem rede.

export type NavGroup = 'Começar' | 'Planejar' | 'Produzir' | 'Resultados' | 'Agência';

/** Ordem dos grupos na navegação. */
export const NAV_GROUPS: readonly NavGroup[] = ['Começar', 'Planejar', 'Produzir', 'Resultados', 'Agência'];

export interface NavItem {
  id: string;
  href: string;
  label: string;
  /** Grupo da tela na navegação. */
  group?: NavGroup;
  /** Palavras extras que a paleta aceita na busca. */
  keywords: string[];
  /** Ação principal da navegação (botão azul). */
  create?: boolean;
  /** Letra do atalho "G depois letra" que abre a tela. */
  shortcut?: string;
}

/** Uma entrada por tela que existe, na ordem do fluxo. As telas novas entram aqui junto com a história que as cria. */
export const NAV_ITEMS: readonly NavItem[] = [
  // Começar: o que se preenche uma vez
  { id: 'marca', href: '/marca', label: 'Identidade', shortcut: 'i', group: 'Começar', keywords: ['marca', 'cores', 'logo', 'visual'] },
  { id: 'negocio', href: '/negocio', label: 'Ficha do negócio', shortcut: 'h', group: 'Começar', keywords: ['negocio', 'produtos', 'precos', 'descontos', 'duvidas', 'objecoes', 'atendimento'] },
  { id: 'instagram', href: '/instagram', label: 'Instagram', group: 'Começar', keywords: ['conexao', 'conta', 'token', 'conectar', 'reconectar'] },
  { id: 'pesquisa', href: '/pesquisa', label: 'Pesquisa', shortcut: 'm', group: 'Planejar', keywords: ['mercado', 'concorrentes', 'concorrencia', 'fontes', 'tendencias'] },
  { id: 'estrategia', href: '/estrategia', label: 'Estratégia', shortcut: 't', group: 'Planejar', keywords: ['comercial', 'vender', 'divulgar', 'oferta', 'vendas', 'anuncio', 'renovacao'] },
  { id: 'funil', href: '/funil', label: 'Funil', shortcut: 'f', group: 'Planejar', keywords: ['funil', 'jornada', 'vendas', 'leads', 'captar', 'etapas', 'atracao', 'conversao', 'estrategia'] },
  { id: 'trafego', href: '/trafego', label: 'Tráfego pago', shortcut: 'j', group: 'Planejar', keywords: ['trafego', 'anuncios', 'verba', 'campanha', 'meta ads', 'impulsionar', 'calculadora'] },
  { id: 'campanha', href: '/campanha', label: 'Campanha completa', shortcut: 'k', group: 'Planejar', keywords: ['campanha', 'completa', 'vender', 'pacote', 'lancamento'] },
  { id: 'pipelines', href: '/pipelines', label: 'Pipelines', shortcut: 'b', group: 'Planejar', keywords: ['pipeline', 'passos', 'workflow', 'fluxo', 'acompanhar'] },
  { id: 'criar', href: '/', label: 'Criar post', shortcut: 'n', group: 'Produzir', keywords: ['novo', 'gerar', 'publicar', 'inicio'], create: true },
  { id: 'pedidos', href: '/pedidos', label: 'Pedidos', shortcut: 'e', group: 'Produzir', keywords: ['briefing', 'pedir', 'agencia', 'agentes', 'tarefa', 'conversa'] },
  { id: 'roteiros', href: '/roteiros', label: 'Roteiros', shortcut: 'd', group: 'Produzir', keywords: ['roteiro', 'video', 'motion', 'reels', 'animacao', 'cenas'] },
  { id: 'calendario', href: '/calendario', label: 'Calendário', shortcut: 'c', group: 'Produzir', keywords: ['datas', 'agenda', 'mes', 'pendentes'] },
  { id: 'aprovacoes', href: '/aprovacoes', label: 'Aprovações', shortcut: 'a', group: 'Produzir', keywords: ['aprovar', 'caixa', 'pendentes', 'rascunhos', 'autonomia', 'recusar'] },
  { id: 'visao-geral', href: '/visao-geral', label: 'Visão geral', shortcut: 'v', group: 'Resultados', keywords: ['inicio', 'resumo', 'conta', 'periodo', 'seguidores', 'crescimento'] },
  { id: 'anuncios', href: '/anuncios', label: 'Anúncios', shortcut: 'g', group: 'Resultados', keywords: ['anuncios', 'meta ads', 'pixel', 'gasto', 'compras', 'roas', 'conversao', 'campanha paga'] },
  { id: 'posts', href: '/posts', label: 'Posts', shortcut: 'p', group: 'Resultados', keywords: ['insights', 'numeros', 'alcance', 'metricas', 'publicados', 'reels'] },
  { id: 'stories', href: '/stories', label: 'Stories', shortcut: 's', group: 'Resultados', keywords: ['story', 'enquete', 'retencao'] },
  { id: 'publico', href: '/publico', label: 'Público', shortcut: 'u', group: 'Resultados', keywords: ['audiencia', 'idade', 'cidade', 'genero', 'horarios', 'seguidores'] },
  { id: 'relatorios', href: '/relatorios', label: 'Relatórios', shortcut: 'r', group: 'Resultados', keywords: ['relatorio', 'exportar', 'csv', 'pdf', 'mensal'] },
  { id: 'equipe', href: '/equipe', label: 'Equipe', shortcut: 'q', group: 'Agência', keywords: ['agentes', 'estrategista', 'redator', 'revisor', 'analista', 'custo por agente'] },
  { id: 'clientes', href: '/clientes', label: 'Clientes', shortcut: 'l', group: 'Agência', keywords: ['cliente', 'empresa', 'empresas', 'trocar', 'ficha', 'novo cliente', 'agencia', 'contas'] },
  // "G depois U" já é do Público; Custos usa a letra "o" de "custos"
  { id: 'custos', href: '/custos', label: 'Custos', shortcut: 'o', group: 'Agência', keywords: ['ia', 'gasto', 'preco', 'tokens', 'teto', 'orcamento', 'provedor', 'dolar'] }
];

/** Telas que o grupo lista no menu lateral; a ação principal fica fora dos grupos, sempre à vista. */
export function groupItems(group: NavGroup): NavItem[] {
  return NAV_ITEMS.filter((item) => item.group === group && !item.create);
}

/** Grupo da tela aberta, o único que o menu lateral abre sozinho; null fora dos grupos. */
export function groupForPath(pathname: string): NavGroup | null {
  return NAV_ITEMS.find((item) => isActivePath(item.href, pathname))?.group ?? null;
}

/** As telas que ficam sempre à mão na barra de baixo do celular; as outras ficam em "Mais". */
export const MOBILE_MAIN_IDS: readonly string[] = ['criar', 'calendario', 'aprovacoes', 'posts'];

/** Chave do navegador com a preferência de manter a barra lateral aberta ("1" = fixa). */
export const NAV_PINNED_KEY = 'post-generator:nav-fixa:v1';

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
  const screens: Command[] = NAV_ITEMS.map((item) => ({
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
