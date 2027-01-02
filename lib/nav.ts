// Telas e atalhos do painel: a navegação (lateral e do celular) e a paleta ⌘K leem a mesma lista. Funções puras, sem tela nem rede.

export type NavGroup = 'Início' | 'Campanha' | 'Calendário' | 'Vendas' | 'Resultados' | 'Ajustes';

/** As seções do menu, na ordem do fluxo. Cada uma é um item; as telas de dentro viram abas no topo. */
export const NAV_GROUPS: readonly NavGroup[] = ['Início', 'Campanha', 'Calendário', 'Vendas', 'Resultados', 'Ajustes'];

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

/** Uma entrada por tela que existe, agrupada por seção. A primeira tela de cada seção é onde o item do menu leva. */
export const NAV_ITEMS: readonly NavItem[] = [
  { id: 'inicio', href: '/inicio', label: 'Início', group: 'Início', keywords: ['hoje', 'pendencias', 'fazer', 'painel'] },
  { id: 'aprovacoes', href: '/aprovacoes', label: 'Aprovações', shortcut: 'a', group: 'Início', keywords: ['aprovar', 'caixa', 'pendentes', 'rascunhos', 'autonomia', 'recusar'] },
  { id: 'campanha', href: '/campanha', label: 'Campanha', shortcut: 'k', group: 'Campanha', keywords: ['campanha', 'completa', 'vender', 'pacote', 'lancamento'] },
  { id: 'produtos', href: '/produtos', label: 'Produtos', shortcut: 'y', group: 'Campanha', keywords: ['produto', 'servico', 'conversa', 'chat', 'agentes', 'ia', 'oferta'] },
  { id: 'calendario', href: '/calendario', label: 'Calendário', shortcut: 'c', group: 'Calendário', keywords: ['datas', 'agenda', 'mes', 'pendentes'] },
  { id: 'criar', href: '/', label: 'Criar post', shortcut: 'n', group: 'Calendário', keywords: ['novo', 'gerar', 'publicar', 'inicio'], create: true },
  { id: 'leads', href: '/leads', label: 'Leads', shortcut: 'w', group: 'Vendas', keywords: ['contatos', 'clientes em potencial', 'crm', 'vendas', 'negocios', 'kanban', 'prospects'] },
  { id: 'leads-crm', href: '/leads-crm', label: 'Leads do CRM', group: 'Vendas', keywords: ['crm', 'contatos', 'vendas', 'lista'] },
  { id: 'caixa', href: '/caixa', label: 'Comentários e Direct', shortcut: 'x', group: 'Vendas', keywords: ['conversas', 'caixa de entrada', 'inbox', 'comentario', 'mensagem', 'direct', 'responder', 'instagram'] },
  { id: 'links', href: '/links', label: 'Links para divulgar', group: 'Vendas', keywords: ['link rastreado', 'bio', 'perfil', 'captura', 'captar', 'contatos', 'formulario', 'whatsapp', 'lgpd', 'cliques'] },
  { id: 'visao-geral', href: '/visao-geral', label: 'Resultados', shortcut: 'v', group: 'Resultados', keywords: ['visao geral', 'inicio', 'resumo', 'conta', 'periodo', 'seguidores', 'crescimento'] },
  { id: 'marca', href: '/marca', label: 'Identidade', shortcut: 'i', group: 'Ajustes', keywords: ['marca', 'cores', 'logo', 'visual'] },
  { id: 'negocio', href: '/negocio', label: 'Ficha do negócio', shortcut: 'h', group: 'Ajustes', keywords: ['negocio', 'produtos', 'precos', 'descontos', 'duvidas', 'objecoes', 'atendimento'] },
  { id: 'instagram', href: '/instagram', label: 'Instagram', group: 'Ajustes', keywords: ['conexao', 'conta', 'token', 'conectar', 'reconectar'] },
  { id: 'equipe', href: '/equipe', label: 'Equipe de IA', shortcut: 'q', group: 'Ajustes', keywords: ['equipe', 'agentes', 'estrategista', 'redator', 'revisor', 'analista', 'custo por agente'] },
  { id: 'custos', href: '/custos', label: 'Custos', shortcut: 'o', group: 'Ajustes', keywords: ['ia', 'gasto', 'preco', 'tokens', 'teto', 'orcamento', 'provedor', 'dolar'] },
  { id: 'clientes', href: '/clientes', label: 'Clientes', shortcut: 'l', group: 'Ajustes', keywords: ['cliente', 'empresa', 'empresas', 'trocar', 'ficha', 'novo cliente', 'agencia', 'contas'] }
];

/** Partes de uma tela: não são item de menu, mas a paleta ⌘K e os atalhos levam direto a elas. */
export const NAV_PARTS: readonly NavItem[] = [
  { id: 'pedidos', href: '/?modo=pedir', label: 'Pedir à equipe', shortcut: 'e', keywords: ['pedidos', 'briefing', 'agencia', 'agentes', 'tarefa', 'conversa'] },
  { id: 'roteiros', href: '/?modo=roteiro', label: 'Roteiro de vídeo', shortcut: 'd', keywords: ['roteiros', 'motion', 'reels', 'animacao', 'cenas'] },
  { id: 'pesquisa', href: '/campanha?passo=plano&parte=pesquisa', label: 'Pesquisa de mercado', shortcut: 'm', keywords: ['concorrentes', 'concorrencia', 'fontes', 'tendencias'] },
  { id: 'estrategia', href: '/campanha?passo=plano&parte=estrategia', label: 'Estratégia', shortcut: 't', keywords: ['comercial', 'vender', 'divulgar', 'oferta', 'vendas', 'anuncio', 'renovacao'] },
  { id: 'funil', href: '/campanha?passo=plano&parte=funil', label: 'Funil de peças', shortcut: 'f', keywords: ['jornada', 'vendas', 'leads', 'captar', 'etapas', 'atracao', 'conversao'] },
  { id: 'trafego', href: '/campanha?passo=plano&parte=anuncio', label: 'Calculadora de anúncio', shortcut: 'j', keywords: ['anuncio', 'verba', 'meta ads', 'impulsionar', 'calculadora', 'trafego pago', 'google ads'] },
  { id: 'pipelines', href: '/campanha?passo=acompanhar', label: 'Acompanhar campanhas', shortcut: 'b', keywords: ['pipelines', 'passos', 'workflow', 'fluxo'] },
  { id: 'posts', href: '/visao-geral?ver=publicacoes', label: 'Publicações', shortcut: 'p', keywords: ['posts', 'insights', 'numeros', 'alcance', 'metricas', 'publicados', 'reels'] },
  { id: 'stories', href: '/visao-geral?ver=publicacoes&tipo=stories', label: 'Stories', shortcut: 's', keywords: ['story', 'enquete', 'retencao'] },
  { id: 'anuncios', href: '/visao-geral?ver=anuncios', label: 'Anúncios', shortcut: 'g', keywords: ['meta ads', 'pixel', 'gasto', 'compras', 'roas', 'conversao', 'campanha paga'] },
  // "G depois U" é do Público; Custos usa a letra "o" de "custos"
  { id: 'publico', href: '/visao-geral?ver=publico', label: 'Público', shortcut: 'u', keywords: ['audiencia', 'idade', 'cidade', 'genero', 'horarios', 'seguidores'] },
  { id: 'relatorios', href: '/visao-geral?exportar=1', label: 'Exportar relatório', shortcut: 'r', keywords: ['relatorios', 'csv', 'pdf', 'mensal'] }
];

/** As telas de uma seção, na ordem das abas. */
export function groupItems(group: NavGroup): NavItem[] {
  return NAV_ITEMS.filter((item) => item.group === group);
}

/** Seção da tela aberta; null fora do menu. */
export function groupForPath(pathname: string): NavGroup | null {
  // A página de imprimir o relatório continua em /relatorios
  if (isActivePath('/relatorios', pathname)) return 'Resultados';
  return NAV_ITEMS.find((item) => isActivePath(item.href, pathname))?.group ?? null;
}

export interface NavSection {
  group: NavGroup;
  /** O nome no menu. */
  label: string;
  /** A tela onde o item do menu leva. */
  item: NavItem;
}

/** Os itens do menu (lateral e celular): um por seção. */
export const NAV_SECTIONS: readonly NavSection[] = NAV_GROUPS.map((group) => {
  const item = groupItems(group)[0]!;
  return { group, label: item.create ? item.label : group, item };
});

/** As seções que cabem na barra do celular; as outras abrem no "Mais". As que têm aviso ficam sempre à vista. */
const MOBILE_GROUPS: readonly NavGroup[] = ['Início', 'Campanha', 'Calendário', 'Vendas', 'Resultados'];
export const MOBILE_SECTIONS: readonly NavSection[] = NAV_SECTIONS.filter((s) => MOBILE_GROUPS.includes(s.group));
export const MOBILE_MORE: readonly NavSection[] = NAV_SECTIONS.filter((s) => !MOBILE_GROUPS.includes(s.group));

/** As abas do topo: as telas da seção aberta. Seção de uma tela só não tem abas. */
export function sectionTabs(pathname: string): NavItem[] {
  const group = groupForPath(pathname);
  const items = group ? groupItems(group) : [];
  return items.length > 1 ? items : [];
}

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
  const screens: Command[] = [...NAV_ITEMS, ...NAV_PARTS].map((item) => ({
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
  return [...NAV_ITEMS, ...NAV_PARTS].find((item) => item.shortcut === key);
}
