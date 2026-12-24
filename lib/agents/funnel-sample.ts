// Um funil de exemplo, só para testes e para a tela ser desenvolvida sem banco nem IA. Nunca vai para o banco do dono.
import type { FunnelBrief, FunnelView } from '@/lib/agents/funnel-types';

export const SAMPLE_BRIEF: FunnelBrief = {
  objetivo: 'Captar contatos de empresas que precisam de certificado digital',
  tipo: 'leads',
  oferta: 'Consulta gratuita sobre o certificado ideal',
  publico: 'Donos de pequenas empresas e contadores',
  duracaoDias: 30,
  ritmo: 'normal'
};

export const SAMPLE_FUNNEL: FunnelView = {
  id: 'fun_exemplo',
  titulo: 'Funil de contatos: certificado digital',
  estado: 'rascunho',
  briefing: SAMPLE_BRIEF,
  resumo: 'Quem não conhece a empresa descobre o assunto, ganha confiança com exemplos e é convidado para uma consulta gratuita.',
  etapas: [
    { etapa: 'atracao', objetivo: 'Ser descoberto por quem ainda não conhece a empresa', mensagem: 'O certificado digital simplifica a rotina da sua empresa', metrica: 'Alcance e novos seguidores', diaInicio: 1, diaFim: 10 },
    { etapa: 'interesse', objetivo: 'Mostrar que a empresa sabe do assunto', mensagem: 'Dúvidas comuns respondidas de forma simples', metrica: 'Salvamentos e compartilhamentos', diaInicio: 11, diaFim: 20 },
    { etapa: 'decisao', objetivo: 'Convidar para a consulta gratuita', mensagem: 'Fale com a gente e escolha o certificado certo', metrica: 'Mensagens recebidas e cliques no link', diaInicio: 21, diaFim: 27 },
    { etapa: 'relacionamento', objetivo: 'Manter perto quem já fechou', mensagem: 'Lembretes de renovação e novidades', metrica: 'Respostas e indicações', diaInicio: 28, diaFim: 30 }
  ],
  pecas: [
    { id: 'p0', ordem: 0, etapa: 'atracao', tipo: 'reel', titulo: 'O que é certificado digital em 30 segundos', tema: 'O que é certificado digital e para que serve', cta: 'Siga para ver mais', dia: 2, texto: null, requestId: null, postDate: null, postSlot: null },
    { id: 'p1', ordem: 1, etapa: 'interesse', tipo: 'carrossel', titulo: '5 dúvidas sobre certificado digital', tema: 'Dúvidas comuns sobre certificado digital', cta: 'Salve para consultar depois', dia: 12, texto: null, requestId: null, postDate: null, postSlot: null },
    { id: 'p2', ordem: 2, etapa: 'decisao', tipo: 'mensagem', titulo: 'Mensagem de convite para a consulta', tema: 'Convite para a consulta gratuita', cta: 'Responda para agendar', dia: 22, texto: null, requestId: null, postDate: null, postSlot: null },
    { id: 'p3', ordem: 3, etapa: 'relacionamento', tipo: 'story', titulo: 'Lembrete de renovação', tema: 'Como saber quando renovar o certificado', cta: 'Chame no direct', dia: 29, texto: null, requestId: null, postDate: null, postSlot: null }
  ],
  taskId: null,
  inicio: null,
  createdAt: '2026-12-17T12:00:00.000Z'
};
