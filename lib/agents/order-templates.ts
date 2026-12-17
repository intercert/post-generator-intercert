// Modelos prontos de pedido: preenchem o briefing guiado para o dono só completar o que falta (o tema, em geral).
import type { Briefing } from '@/lib/agents/task-types';

export interface BriefingTemplate {
  id: string;
  nome: string;
  descricao: string;
  briefing: Briefing;
  /** Exemplo de tema para o campo vazio. */
  temaExemplo: string;
}

export const BRIEFING_TEMPLATES: readonly BriefingTemplate[] = [
  {
    id: 'data-comemorativa',
    nome: 'Post de data comemorativa',
    descricao: 'Um post para uma data do calendário, no tom da empresa.',
    briefing: { objetivo: 'Post para uma data comemorativa, para engajar os seguidores', formato: 'feed', publico: 'Clientes e seguidores da empresa' },
    temaExemplo: 'Dia do Cliente'
  },
  {
    id: 'divulgar-servico',
    nome: 'Divulgar serviço',
    descricao: 'Apresenta um serviço da empresa e convida para o contato.',
    briefing: { objetivo: 'Divulgar um serviço da empresa e gerar contatos', formato: 'carrossel' },
    temaExemplo: 'O serviço que você quer divulgar'
  },
  {
    id: 'campanha-4-posts',
    nome: 'Campanha de 4 posts',
    descricao: 'Quatro posts que se completam: apresentação, benefício, dúvida comum e convite.',
    briefing: { objetivo: 'Campanha de 4 posts para apresentar e divulgar o tema' },
    temaExemplo: 'O tema da campanha'
  },
  {
    id: 'dica-rapida',
    nome: 'Dica rápida',
    descricao: 'Um post educativo com uma dica útil para o público.',
    briefing: { objetivo: 'Post educativo com uma dica útil para o público', formato: 'feed' },
    temaExemplo: 'Uma dúvida frequente dos seus clientes'
  }
];
