// Lógica de tela da Pesquisa de mercado. Funções puras, sem tela nem rede.
import { createPostHref } from '@/lib/agents/order-output';
import { formatDate } from '@/lib/strategy/view';
import type { ResearchIdea, ResearchListItem, ResearchView } from './types';

export const EXAMPLES: readonly { label: string; texto: string }[] = [
  { label: 'Certificado digital', texto: 'Certificado digital para pequenas empresas em Goiânia' },
  { label: 'Preços do mercado', texto: 'Quanto os concorrentes cobram pelo nosso principal serviço?' },
  { label: 'Divulgação', texto: 'Como as empresas do meu ramo estão se divulgando?' }
];

/** Criar post com o tema da ideia e o objetivo dela. */
export const ideaPostHref = (idea: Pick<ResearchIdea, 'titulo' | 'descricao' | 'objetivo'>): string =>
  createPostHref({ tema: idea.descricao ? `${idea.titulo}: ${idea.descricao}` : idea.titulo, titulo: idea.titulo }, idea.objetivo);

export const listLine = (item: Pick<ResearchListItem, 'fontes' | 'createdAt'>): string =>
  `${item.fontes} ${item.fontes === 1 ? 'fonte' : 'fontes'} · ${formatDate(item.createdAt)}`;

export const toListItem = (v: ResearchView): ResearchListItem => ({ id: v.id, titulo: v.titulo, fontes: v.fontes.length, createdAt: v.createdAt });
