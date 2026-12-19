// Contrato do Criador de estratégia comercial (rota /estrategia). O dono diz a intenção ("chamar o pessoal para renovar o
// certificado no site, com desconto") e a IA monta um funil de vendas em camadas. É outra ferramenta: o funil de conteúdo
// (/funil) continua como está. Sem Prisma, Next nem rede aqui: o navegador também usa.
//
// Regras: a estratégia só PLANEJA (nada é enviado, anunciado ou publicado sozinho); verba e resultados são estimativas e
// dado que o dono não informou não é inventado (preço, desconto, prazo, link): vira aviso ou pergunta.
//
// Rotas (protegidas pelo login, tudo por workspaceId):
//   GET    /api/estrategias                → { estrategias: StrategyListItem[] }
//   POST   /api/estrategias  StrategyBrief → { estrategia: StrategyView }   (keep-alive, IA)
//   GET    /api/estrategias/[id]           → { estrategia: StrategyView }
//   DELETE /api/estrategias/[id]           → { ok: true }

/** O pedido do dono. Só a intenção é obrigatória. */
export interface StrategyBrief {
  intencao: string;
  produto?: string;
  preco?: string;
  desconto?: string;
  prazo?: string;
  link?: string;
  /** Verba de anúncio por mês, como o dono escreveu. */
  verba?: string;
  /** Onde a empresa atende: WhatsApp, direct, site, telefone... */
  canais?: string;
}

export const STRATEGY_LIMITS = { intencao: 600, campo: 200, camadasMin: 3, camadasMax: 7, itens: 6, texto: 1500 } as const;

export const LAYER_KINDS = ['anuncio', 'conteudo', 'captura', 'atendimento', 'objecoes', 'fechamento', 'retorno', 'pos-venda', 'base'] as const;
export type LayerKind = (typeof LAYER_KINDS)[number];

export interface StrategyMessage {
  titulo: string;
  texto: string;
}

export interface StrategyLayer {
  tipo: LayerKind;
  /** Curto, para dentro do funil. Ex.: "Base que vai vencer". */
  nome: string;
  publico: string;
  canal: string;
  /** O que fazer nesta camada, em uma ou duas frases. */
  acao: string;
  /** O que a IA entrega. */
  entregas: string[];
  /** Quando a pessoa passa para a camada seguinte. */
  avanca: string;
  metrica: string;
  /** Só para camadas com anúncio: sugestão, sempre tratada como estimativa. */
  anuncio?: { conteudo: string; legenda: string; publico: string; verba: string };
  /** Textos prontos para copiar (WhatsApp, direct, e-mail). */
  mensagens: StrategyMessage[];
  objecoes: { objecao: string; resposta: string }[];
  /** Campos sugeridos do formulário, nas camadas de captura. */
  formulario: string[];
}

export interface StrategyPlan {
  titulo: string;
  resumo: string;
  /** Por onde começar e por quê. */
  prioridade: string;
  metricaChave: string;
  camadas: StrategyLayer[];
  /** O que falta saber e suposições feitas. */
  avisos: string[];
}

export interface StrategyView extends StrategyPlan {
  id: string;
  briefing: StrategyBrief;
  /** `ia` ou `modelo` (quando a IA falhou e entrou o plano padrão). */
  origem: 'ia' | 'modelo';
  createdAt: string;
}

export interface StrategyListItem {
  id: string;
  titulo: string;
  camadas: number;
  createdAt: string;
}
