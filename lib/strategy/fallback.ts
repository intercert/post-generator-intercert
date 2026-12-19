// O modelo de reserva, sem IA: escolhe o desenho pela intenção e usa só o que o dono informou. O que falta vira
// marcador ([link]) e aviso; nada é inventado.
import { TITLE_MAX, clip } from '@/lib/strategy/text';
import type { LayerKind, StrategyBrief, StrategyLayer, StrategyPlan } from '@/lib/strategy/types';

export type StrategyCase = 'renovacao' | 'reativacao' | 'agendamento' | 'venda' | 'captacao';

export function caseOf(brief: Pick<StrategyBrief, 'intencao'>): StrategyCase {
  const t = brief.intencao.toLowerCase();
  if (/renov|venc|recompra/.test(t)) return 'renovacao';
  if (/reativ|inativ|sumi|parad|voltar a comprar|recuperar clientes/.test(t)) return 'reativacao';
  if (/agend|marcar|reuni[ãa]o|consulta/.test(t)) return 'agendamento';
  if (/vend|oferta|promo|lan[çc]|compr|descont/.test(t)) return 'venda';
  return 'captacao';
}

interface Ctx {
  /** O que se vende ou renova. */
  item: string;
  /** Frases com o que o dono informou (preço, condição e prazo); vazias quando ele não informou. */
  oferta: string;
  link: string;
  canais: string;
  verba: string;
}

function contextOf(brief: StrategyBrief, kind: StrategyCase): Ctx {
  const oferta = [
    brief.preco ? `Valor: ${brief.preco}.` : '',
    brief.desconto ? `Condição especial: ${brief.desconto}.` : '',
    brief.prazo ? `Prazo: ${brief.prazo}.` : ''
  ].filter(Boolean).join(' ');
  return {
    item: brief.produto ?? (/certificado/i.test(brief.intencao) ? 'certificado' : kind === 'agendamento' ? 'atendimento' : 'nossa oferta'),
    oferta: oferta ? ` ${oferta}` : '',
    link: brief.link ?? '[link]',
    canais: brief.canais ?? 'WhatsApp e direct do Instagram',
    verba: brief.verba
      ? `Estimativa: divida a verba informada (${brief.verba}) em testes de uma semana e mantenha o que trouxer contato mais barato.`
      : 'Estimativa para testar: R$ 15 a R$ 30 por dia durante uma semana, ajustando pelo custo por contato.'
  };
}

type LayerInput = Pick<StrategyLayer, 'tipo' | 'nome' | 'publico' | 'canal' | 'acao' | 'entregas' | 'avanca' | 'metrica'> & Partial<Pick<StrategyLayer, 'anuncio' | 'mensagens' | 'objecoes' | 'formulario'>>;

const layer = (l: LayerInput): StrategyLayer => ({ ...l, mensagens: l.mensagens ?? [], objecoes: l.objecoes ?? [], formulario: l.formulario ?? [] });

const msg = (titulo: string, texto: string) => ({ titulo, texto });

function ad(c: Ctx, publico: string): StrategyLayer {
  const tipo: LayerKind = 'anuncio';
  return layer({
    tipo,
    nome: 'Anúncio',
    publico,
    canal: 'Anúncios no Instagram e no Facebook',
    acao: 'Anunciar com uma mensagem direta e um único convite, levando para o contato ou para a página.',
    entregas: ['Roteiro do anúncio', 'Legenda pronta', 'Sugestão de público e verba'],
    avanca: 'A pessoa clica no anúncio ou manda mensagem.',
    metrica: 'Custo por clique e por conversa iniciada',
    anuncio: {
      conteudo: `Imagem ou vídeo curto mostrando para quem serve e o próximo passo: ${c.item}.`,
      legenda: `Precisa de ${c.item}?${c.oferta} Fale com a gente ou acesse ${c.link}.`,
      publico,
      verba: c.verba
    }
  });
}

function atendimento(c: Ctx, first: string): StrategyLayer {
  return layer({
    tipo: 'atendimento',
    nome: 'Conversa',
    publico: 'Quem respondeu ou precisa ser chamado',
    canal: c.canais,
    acao: 'Responder rápido, entender a necessidade e indicar o próximo passo.',
    entregas: ['Mensagem de abertura', 'Perguntas de qualificação'],
    avanca: 'A pessoa confirma o interesse.',
    metrica: 'Conversas respondidas e tempo de resposta',
    mensagens: [msg('Abertura', first)]
  });
}

function objecoes(c: Ctx): StrategyLayer {
  return layer({
    tipo: 'objecoes',
    nome: 'Dúvidas e objeções',
    publico: 'Quem demonstrou interesse, mas não decidiu',
    canal: c.canais,
    acao: 'Responder às dúvidas com clareza, sem prometer o que não está confirmado.',
    entregas: ['Respostas para as objeções mais comuns'],
    avanca: 'A dúvida é resolvida e a pessoa pede para seguir.',
    metrica: 'Conversas que avançam depois da dúvida',
    objecoes: [
      { objecao: 'Está caro.', resposta: 'Entendo. Posso explicar o que está incluído e as formas de pagamento disponíveis para você comparar com calma.' },
      { objecao: 'Vou ver depois.', resposta: 'Claro. Posso deixar anotado e chamar você de novo em um momento melhor?' },
      { objecao: 'Não sei como fazer.', resposta: `Sem problema, explicamos o passo a passo. O caminho começa em ${c.link}.` }
    ]
  });
}

function fechamento(c: Ctx, nome: string, texto: string, metrica: string): StrategyLayer {
  return layer({
    tipo: 'fechamento',
    nome,
    publico: 'Quem já decidiu seguir',
    canal: c.canais,
    acao: 'Enviar o caminho para concluir e acompanhar até o fim.',
    entregas: ['Mensagem de fechamento', 'Passo a passo para concluir'],
    avanca: 'A pessoa conclui.',
    metrica,
    mensagens: [msg('Fechamento', texto)]
  });
}

function retorno(c: Ctx): StrategyLayer {
  return layer({
    tipo: 'retorno',
    nome: 'Retomada',
    publico: 'Quem não respondeu ou parou no meio',
    canal: c.canais,
    acao: 'Chamar de novo depois de alguns dias, no máximo duas vezes, e respeitar quem não quiser.',
    entregas: ['Mensagem de retomada'],
    avanca: 'A pessoa volta a conversar.',
    metrica: 'Contatos recuperados',
    mensagens: [msg('Retomada', `Oi! Passando para saber se você ainda quer ajuda com ${c.item}.${c.oferta} Se preferir não receber mais mensagens, é só avisar.`)]
  });
}

function posVenda(c: Ctx): StrategyLayer {
  return layer({
    tipo: 'pos-venda',
    nome: 'Pós-venda',
    publico: 'Quem concluiu',
    canal: c.canais,
    acao: 'Agradecer, confirmar se deu tudo certo, pedir indicação e anotar quando voltar a falar.',
    entregas: ['Mensagem de agradecimento', 'Pedido de indicação'],
    avanca: 'O cliente volta a comprar ou indica alguém.',
    metrica: 'Indicações e recompras',
    mensagens: [msg('Agradecimento', 'Obrigado pela confiança! Deu tudo certo? Se conhecer alguém que precise, pode indicar a gente.')]
  });
}

function captura(c: Ctx): StrategyLayer {
  return layer({
    tipo: 'captura',
    nome: 'Contato captado',
    publico: 'Quem clicou e quer saber mais',
    canal: 'Formulário, WhatsApp ou direct',
    acao: 'Pedir só o necessário para retornar o contato, avisando para que os dados serão usados.',
    entregas: ['Formulário curto', 'Mensagem de confirmação'],
    avanca: 'A pessoa deixa o contato.',
    metrica: 'Contatos captados',
    formulario: ['Nome', 'WhatsApp', 'O que você procura', 'Autorizo o contato'],
    mensagens: [msg('Confirmação', `Recebemos seu contato sobre ${c.item}. Já vamos falar com você.`)]
  });
}

function base(nome: string, publico: string, acao: string, entregas: string[]): StrategyLayer {
  return layer({
    tipo: 'base',
    nome,
    publico,
    canal: 'Cadastro de clientes',
    acao,
    entregas,
    avanca: 'O cliente está na lista com contato conferido.',
    metrica: 'Clientes com contato válido'
  });
}

type Design = Omit<StrategyPlan, 'avisos'>;

function design(kind: StrategyCase, c: Ctx): Design {
  switch (kind) {
    case 'renovacao':
      return {
        titulo: 'Renovação',
        resumo: `Chamar primeiro quem já é cliente para renovar (${c.item}), tirar dúvidas, levar ao site e retomar quem não respondeu.`,
        prioridade: 'Comece pela base de clientes, por quem vence primeiro: eles já conhecem a empresa e custam menos que um cliente novo.',
        metricaChave: 'Renovações concluídas sobre o total de clientes chamados',
        camadas: [
          base('Base que vai vencer', 'Clientes com vencimento próximo ou já vencido', 'Separar a lista por data de vencimento e conferir o contato de cada pessoa.', ['Lista por data de vencimento', 'Ordem de contato']),
          atendimento(c, `Oi! Está na hora de renovar: ${c.item}.${c.oferta} A renovação começa em ${c.link}. Posso ajudar?`),
          objecoes(c),
          fechamento(c, 'Renovação no site', `Para renovar é só acessar ${c.link}.${c.oferta} Se travar em algum passo, me chame aqui.`, 'Renovações concluídas'),
          retorno(c),
          posVenda(c)
        ]
      };
    case 'reativacao':
      return {
        titulo: 'Reativação de clientes',
        resumo: `Voltar a falar com quem já comprou e está parado, ouvindo o motivo antes de oferecer: ${c.item}.`,
        prioridade: 'Comece pelos clientes que compraram mais recentemente: a lembrança da empresa ainda é forte.',
        metricaChave: 'Clientes que voltaram a comprar',
        camadas: [
          base('Clientes parados', 'Quem já comprou e não voltou', 'Separar por data da última compra e conferir quem autorizou contato.', ['Lista de clientes parados']),
          atendimento(c, `Oi! Faz um tempo que não falamos. Podemos ajudar de novo com ${c.item}?${c.oferta}`),
          objecoes(c),
          fechamento(c, 'Nova compra', `Para seguir é só acessar ${c.link}.${c.oferta}`, 'Clientes reativados'),
          posVenda(c)
        ]
      };
    case 'agendamento':
      return {
        titulo: 'Agendamentos',
        resumo: `Atrair interessados, captar o contato e levar até o horário marcado: ${c.item}.`,
        prioridade: 'Comece pelo atendimento: deixe horários e respostas prontos antes de anunciar.',
        metricaChave: 'Atendimentos realizados',
        camadas: [
          ad(c, 'Pessoas da região atendida com interesse no assunto'),
          captura(c),
          atendimento(c, `Oi! Vamos marcar seu horário para ${c.item}? Me diga o melhor dia e período.`),
          fechamento(c, 'Horário marcado', 'Seu horário está reservado. Vamos confirmar um dia antes, combinado?', 'Horários confirmados'),
          retorno(c)
        ]
      };
    case 'venda':
      return {
        titulo: 'Venda',
        resumo: `Do anúncio ao pós-venda: apresentar, captar o contato, conversar, tirar dúvidas e concluir a venda: ${c.item}.`,
        prioridade: 'Comece pela página ou pelo WhatsApp que recebe o pedido e só depois ligue o anúncio.',
        metricaChave: 'Vendas concluídas',
        camadas: [
          ad(c, 'Pessoas da região atendida que podem precisar da oferta'),
          captura(c),
          atendimento(c, `Oi! Vi seu interesse em ${c.item}.${c.oferta} Posso tirar alguma dúvida?`),
          objecoes(c),
          fechamento(c, 'Compra', `Para concluir é só acessar ${c.link}.${c.oferta}`, 'Vendas concluídas'),
          retorno(c),
          posVenda(c)
        ]
      };
    case 'captacao':
      return {
        titulo: 'Captação de clientes',
        resumo: `Ser descoberto, captar o contato e transformar em conversa: ${c.item}.`,
        prioridade: 'Comece pelo conteúdo que mostra o problema que a empresa resolve e use o anúncio para ampliar o que funcionar.',
        metricaChave: 'Contatos que viraram clientes',
        camadas: [
          layer({
            tipo: 'conteudo',
            nome: 'Descoberta',
            publico: 'Quem ainda não conhece a empresa',
            canal: 'Instagram',
            acao: 'Publicar conteúdo útil sobre as dúvidas do público, com um convite claro.',
            entregas: ['Ideias de post', 'Chamada para contato'],
            avanca: 'A pessoa interage ou visita o perfil.',
            metrica: 'Alcance e visitas ao perfil'
          }),
          ad(c, 'Pessoas da região atendida com interesse no assunto'),
          captura(c),
          atendimento(c, `Oi! Vi seu interesse em ${c.item}. Me conta o que você precisa?`),
          fechamento(c, 'Fechamento', `Para seguir é só acessar ${c.link}.${c.oferta}`, 'Novos clientes'),
          posVenda(c)
        ]
      };
  }
}

export function planDeterministic(brief: StrategyBrief): StrategyPlan {
  const kind = caseOf(brief);
  const d = design(kind, contextOf(brief, kind));
  return { ...d, titulo: clip(brief.produto ? `${d.titulo}: ${brief.produto}` : `Funil de ${d.titulo.toLowerCase()}`, TITLE_MAX), avisos: [] };
}
