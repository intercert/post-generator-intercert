// Lógica de tela da Estratégia comercial: exemplos, formulário e textos. Funções puras, sem tela nem rede.
import { createPostHref } from '@/lib/agents/order-output';
import { STRATEGY_LIMITS, type LayerKind, type StrategyBrief, type StrategyLayer, type StrategyListItem, type StrategyView } from './types';

export const EXAMPLES: readonly { label: string; texto: string }[] = [
  { label: 'Renovação de certificado com desconto', texto: 'Quero chamar o pessoal para renovar o certificado digital no site, com desconto.' },
  { label: 'Venda no site', texto: 'Quero fazer uma oferta para vender um produto pelo meu site.' },
  { label: 'Divulgar um serviço', texto: 'Quero divulgar um serviço da empresa e receber pedidos de orçamento pelo WhatsApp.' }
];

export type DetailKey = Exclude<keyof StrategyBrief, 'intencao'>;

/** Os detalhes opcionais do pedido, na ordem do formulário. */
export const DETAIL_FIELDS: readonly { key: DetailKey; label: string; placeholder: string }[] = [
  { key: 'produto', label: 'Produto ou serviço', placeholder: 'Ex.: certificado digital e-CPF A1' },
  { key: 'preco', label: 'Preço', placeholder: 'Ex.: R$ 150' },
  { key: 'desconto', label: 'Desconto', placeholder: 'Ex.: 10% na renovação' },
  { key: 'prazo', label: 'Prazo', placeholder: 'Ex.: até o fim do mês' },
  { key: 'link', label: 'Link', placeholder: 'Ex.: https://suaempresa.com.br/renovar' },
  { key: 'verba', label: 'Verba de anúncio por mês', placeholder: 'Ex.: R$ 300' },
  { key: 'canais', label: 'Canais de atendimento', placeholder: 'Ex.: WhatsApp, direct e telefone' }
];

export type BriefForm = Record<keyof StrategyBrief, string>;

export const EMPTY_FORM: BriefForm = { intencao: '', produto: '', preco: '', desconto: '', prazo: '', link: '', verba: '', canais: '' };

/** O pedido pronto para a API: textos aparados e só com o que foi preenchido. */
export function briefFromForm(form: BriefForm): { ok: true; brief: StrategyBrief } | { ok: false; error: string } {
  const intencao = form.intencao.trim();
  if (!intencao) return { ok: false, error: 'Conte o que você quer vender ou divulgar.' };
  if (intencao.length > STRATEGY_LIMITS.intencao) return { ok: false, error: `Use no máximo ${STRATEGY_LIMITS.intencao} caracteres.` };
  const brief: StrategyBrief = { intencao };
  for (const { key, label } of DETAIL_FIELDS) {
    const value = form[key].trim();
    if (value.length > STRATEGY_LIMITS.campo) return { ok: false, error: `${label}: use no máximo ${STRATEGY_LIMITS.campo} caracteres.` };
    if (value) brief[key] = value;
  }
  return { ok: true, brief };
}

export const LAYER_KIND_LABEL: Record<LayerKind, string> = {
  anuncio: 'Anúncio',
  conteudo: 'Conteúdo',
  captura: 'Captura de contato',
  atendimento: 'Atendimento',
  objecoes: 'Objeções',
  fechamento: 'Fechamento',
  retorno: 'Retorno',
  'pos-venda': 'Pós-venda',
  base: 'Base de clientes'
};

/** Posição válida da camada escolhida; null quando não há camada. */
export function selectedIndex(selected: number | null, total: number): number | null {
  if (total <= 0) return null;
  if (selected === null) return 0;
  return Math.min(Math.max(selected, 0), total - 1);
}

/** O tema de um post desta camada: o conteúdo do anúncio, ou o nome e o que fazer. */
export const layerTheme = (layer: Pick<StrategyLayer, 'nome' | 'acao' | 'anuncio'>): string => layer.anuncio?.conteudo.trim() || `${layer.nome}: ${layer.acao}`;

/** Criar post já com o tema da camada e, como direcionamento, a intenção do dono. */
export function layerPostHref(estrategia: Pick<StrategyView, 'briefing'>, layer: Pick<StrategyLayer, 'nome' | 'acao' | 'anuncio'>): string {
  return createPostHref({ tema: layerTheme(layer), titulo: layer.nome }, estrategia.briefing.intencao);
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'data desconhecida' : date.toLocaleDateString('pt-BR');
}

export const listLine = (item: Pick<StrategyListItem, 'camadas' | 'createdAt'>): string =>
  `${item.camadas} ${item.camadas === 1 ? 'camada' : 'camadas'} · ${formatDate(item.createdAt)}`;

/** O resumo de uma estratégia para a lista. */
export const toListItem = (e: StrategyView): StrategyListItem => ({ id: e.id, titulo: e.titulo, camadas: e.camadas.length, createdAt: e.createdAt });
