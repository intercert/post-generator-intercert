import type { ChatAgentId } from '@/lib/products/agents';

/** Atalhos da conversa vazia: escolhem o agente e deixam o pedido escrito, para o dono ajustar antes de enviar. */
export const STARTERS: readonly { titulo: string; agente: ChatAgentId; texto: string }[] = [
  { titulo: 'Traçar o plano de vendas', agente: 'estrategista', texto: 'Quero traçar um plano de vendas para este produto. Antes de montar, me faça as perguntas que faltam.' },
  { titulo: 'Criar textos de anúncio', agente: 'copywriter', texto: 'Crie 3 opções de anúncio para este produto, cada uma com um ângulo diferente.' },
  { titulo: 'Planejar a campanha', agente: 'meta-ads', texto: 'Quero anunciar este produto no Instagram e no Facebook. Que campanha você recomenda e com quanto começar?' },
  { titulo: 'Analisar os meus números', agente: 'analista', texto: 'Analise os números da minha campanha: ' }
];
