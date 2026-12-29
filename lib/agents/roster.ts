// A equipe da agência: quem são os agentes e que tarefas de IA (lib/ai/usage.ts) cada um usa. Fonte única para a tela
// Equipe, a caixa de Aprovações e o coordenador de Pedidos. Os nomes são provisórios (o dono decide depois).
import type { AiTask } from '@/lib/ai/usage';

export const AGENT_IDS = ['estrategista', 'redator', 'diretor-de-arte', 'revisor-de-marca', 'gerente-de-publicacao', 'analista', 'arquiteto-de-funil'] as const;
export type AgentId = (typeof AGENT_IDS)[number];

export interface AgentInfo {
  id: AgentId;
  nome: string;
  papel: string;
  /** O que faz, em uma frase para o dono. */
  descricao: string;
  /** Tarefas de IA que ele usa; o custo dele é a soma de `AiUsage` dessas tarefas. */
  tarefasIa: readonly AiTask[];
  /** 'ativo' já trabalha; 'em-breve' aparece na equipe mas ainda não faz nada. */
  situacao: 'ativo' | 'em-breve';
}

export const ROSTER: readonly AgentInfo[] = [
  { id: 'estrategista', nome: 'Estrategista', papel: 'Pauta', descricao: 'Propõe os posts do mês a partir da marca, das datas e do que funcionou.', tarefasIa: ['pauta-mensal', 'plano-pedido', 'pesquisa-mercado', 'plano-trafego', 'plano-anuncios'], situacao: 'ativo' },
  { id: 'redator', nome: 'Redator', papel: 'Texto', descricao: 'Escreve título, legenda e hashtags no tom da empresa.', tarefasIa: ['texto-post', 'roteiro-video'], situacao: 'ativo' },
  { id: 'diretor-de-arte', nome: 'Diretor de arte', papel: 'Imagem', descricao: 'Cria a arte pela identidade visual da empresa.', tarefasIa: ['imagem-post', 'analise-marca'], situacao: 'ativo' },
  { id: 'revisor-de-marca', nome: 'Revisor de marca', papel: 'Revisão', descricao: 'Confere o texto do post contra a identidade e aponta o que ajustar.', tarefasIa: ['revisao-marca'], situacao: 'ativo' },
  { id: 'gerente-de-publicacao', nome: 'Gerente de publicação', papel: 'Publicação', descricao: 'Prepara a publicação e o agendamento; só o dono aprova.', tarefasIa: [], situacao: 'ativo' },
  { id: 'analista', nome: 'Analista', papel: 'Resultados', descricao: 'Explica o que os números significam e o que fazer em seguida.', tarefasIa: ['analise-resultados'], situacao: 'ativo' },
  { id: 'arquiteto-de-funil', nome: 'Arquiteto de funil', papel: 'Funil', descricao: 'Monta o funil de marketing: etapas, peças e o que medir em cada uma.', tarefasIa: ['funil-marketing', 'estrategia-comercial'], situacao: 'ativo' }
];

export function isAgentId(value: unknown): value is AgentId {
  return typeof value === 'string' && (AGENT_IDS as readonly string[]).includes(value);
}

export function agentInfo(id: AgentId): AgentInfo {
  return ROSTER.find((a) => a.id === id) as AgentInfo;
}

/** Qual agente é dono de uma tarefa de IA (para atribuir custo). */
export function agentOfAiTask(task: AiTask): AgentId | null {
  return ROSTER.find((a) => a.tarefasIa.includes(task))?.id ?? null;
}
