// Contrato da Pesquisa de mercado (rota /pesquisa). O dono escreve o que quer saber e a IA pesquisa na web de verdade e
// devolve um relatório com as fontes. Sem Prisma, Next nem rede aqui: o navegador também usa.
//
// Regras: os links das fontes vêm SÓ dos metadados da busca (nunca do texto do modelo) e são http/https; o que os itens
// citam são os números `n` das fontes. Sem busca na web disponível, não há relatório: o erro é claro. Nada é publicado.
//
// Rotas (protegidas pelo login, tudo por workspaceId):
//   GET    /api/pesquisas                   → { pesquisas: ResearchListItem[] }
//   POST   /api/pesquisas  ResearchRequest  → { pesquisa: ResearchView }   (keep-alive, IA com busca)
//   GET    /api/pesquisas/[id]              → { pesquisa: ResearchView }
//   DELETE /api/pesquisas/[id]              → { ok: true }

export interface ResearchRequest {
  pergunta: string;
  /** Nomes ou sites, como o dono escreveu. */
  concorrentes?: string;
  regiao?: string;
  /** Termos que o dono quer ver pesquisados, separados por vírgula. */
  palavrasChave?: string;
}

export const RESEARCH_LIMITS = { pergunta: 500, concorrentes: 500, regiao: 120, palavrasChave: 300, itens: 8, texto: 1500, fontes: 30 } as const;

export interface ResearchSource {
  /** Número usado pelos itens para dizer de onde vieram (começa em 1). */
  n: number;
  titulo: string;
  url: string;
}

export interface ResearchPoint {
  texto: string;
  /** Números das fontes; vazio quando é leitura da IA, sem fonte direta. */
  fontes: number[];
}

export interface Competitor {
  nome: string;
  /** Só quando o endereço apareceu na busca ou foi informado pelo dono. */
  site?: string;
  oferta: string;
  /** Só quando publicado. */
  preco?: string;
  fortes: string[];
  fracos: string[];
  divulgacao: string;
  fontes: number[];
}

/** Um termo que o público pesquisa. Sem volume de busca: a pesquisa na web não informa esse número. */
export interface Keyword {
  termo: string;
  /** O que a pessoa quer quando pesquisa. */
  intencao: string;
  /** Onde e como usar: post, anúncio, página. */
  uso: string;
  fontes: number[];
}

export const IDEA_KINDS = ['acao', 'conteudo'] as const;
export type IdeaKind = (typeof IDEA_KINDS)[number];

export interface ResearchIdea {
  tipo: IdeaKind;
  titulo: string;
  descricao: string;
  objetivo: string;
}

export interface ResearchReport {
  titulo: string;
  resumo: string;
  panorama: ResearchPoint[];
  concorrentes: Competitor[];
  oportunidades: ResearchPoint[];
  ameacas: ResearchPoint[];
  palavrasChave: Keyword[];
  ideias: ResearchIdea[];
  fontes: ResearchSource[];
  avisos: string[];
}

export interface ResearchView extends ResearchReport {
  id: string;
  pedido: ResearchRequest;
  createdAt: string;
}

export interface ResearchListItem {
  id: string;
  titulo: string;
  fontes: number;
  createdAt: string;
}
