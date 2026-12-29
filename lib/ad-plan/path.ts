// "Caminho da venda": o funil do dono (quem vê, se interessa, chama, compra, renova e indica), por canal de venda.
// Regra do dono: a venda é sempre levada para o site; outro canal só quando não der. Recomendações fixas, sem IA e sem
// rede. Os números mostrados são só os que o sistema já tem; o resto é "sem dado".
import type { AdsNumbers } from '@/lib/ads/types';
import type { ResultRow } from '@/lib/capture/types';
import type { LeadView } from '@/lib/leads/lead-types';
import { AD_NETWORK_LABEL, type AdNetwork } from './types';

export const SALES_CHANNELS = ['site', 'loja', 'vendedores', 'contador', 'afiliado'] as const;
export type SalesChannel = (typeof SALES_CHANNELS)[number];
export const SALES_CHANNEL_LABEL: Record<SalesChannel, string> = {
  site: 'Site e WhatsApp',
  loja: 'Loja física',
  vendedores: 'Vendedores',
  contador: 'Contadores',
  afiliado: 'Afiliados'
};

/** Só estes canais recebem anúncio pago; nos outros a venda vem de gente. */
export const PAID_CHANNELS: readonly SalesChannel[] = ['site', 'loja'];

export const SITE_RULE = 'Regra: sempre que der, a compra é feita no site. Os outros canais entram só quando não der, e mesmo eles mandam para o site.';

export const CHANNEL_SUMMARY: Record<SalesChannel, string> = {
  site: 'O caminho preferido. A pessoa vê o anúncio, vai para o site e compra. O WhatsApp só tira a dúvida e devolve para o site.',
  loja: 'Para quem não consegue ou não quer comprar pelo site. Quem puder, a loja ensina a comprar (e renovar) no site.',
  vendedores: 'Não precisa de anúncio próprio: o vendedor recebe os contatos, tira a dúvida e, sempre que der, manda o link de compra do site.',
  contador: 'É parceria, não anúncio: você convida o contador, ele indica o link do site com o código dele, o cliente compra e a comissão dele continua valendo.',
  afiliado: 'É parceria, como a do contador: cada afiliado divulga o link do site com o código dele e recebe pelo que vender.'
};

/** Recomendação geral para quem vende certificado digital, na ordem do que leva ao site. Não sai dos números da empresa. */
export const PRIORITIES: readonly { titulo: string; motivo: string }[] = [
  { titulo: 'Renovação pelo site', motivo: 'O certificado vence e o cliente já conhece a empresa. Avisar antes, com o link do site, costuma ser a venda mais barata.' },
  { titulo: 'Contadores, com link do site', motivo: 'Um contador atende muitas empresas que precisam de certificado. O código dele garante a comissão e a compra continua no site.' },
  { titulo: 'Google, na busca, levando ao site', motivo: 'Quem pesquisa por certificado digital já está querendo comprar.' },
  { titulo: 'Meta (Facebook e Instagram), levando ao site', motivo: 'Faz a empresa ser lembrada, mas fala com quem não está procurando naquele momento. Vem depois da busca.' },
  { titulo: 'Afiliados, com link do site', motivo: 'Precisa de regra, código, conferência e comissão. Vale quando os caminhos acima já funcionam.' }
];

/** O site é externo: este sistema não o altera. São sugestões para quem cuida dele. */
export const SITE_SUGGESTIONS: readonly string[] = [
  'Botão de ajuda visível na hora do pagamento, abrindo o WhatsApp já com o assunto preenchido.',
  'Antes de pagar, mostrar o que a pessoa vai precisar ter em mãos (documentos e como será a validação).',
  'Permitir voltar a um pedido não terminado, sem preencher tudo de novo.',
  'Mensagem clara quando o pagamento falhar, dizendo o que fazer.',
  'Depois da compra, dizer o próximo passo e o prazo de atendimento que a empresa realmente cumpre.',
  'Campo para o código do contador ou do afiliado, guardado junto do pedido.'
];

export const PATH_STAGES = ['ver', 'interesse', 'chama', 'compra', 'renova'] as const;
export type PathStageId = (typeof PATH_STAGES)[number];

const TITLES: Record<PathStageId, string> = {
  ver: 'Quem vê',
  interesse: 'Quem se interessa',
  chama: 'Quem chama',
  compra: 'Quem compra',
  renova: 'Quem renova e indica'
};

export interface PathLink {
  rotulo: string;
  href: string;
}

export interface PathStage {
  id: PathStageId;
  titulo: string;
  /** Quem é essa pessoa neste canal; uma linha no desenho do funil. */
  resumo: string;
  /** A próxima ação recomendada, uma só. */
  acao: string;
  porque: string;
  comoMedir: string[];
  atalhos: PathLink[];
}

const LINKS: PathLink = { rotulo: 'Criar um link', href: '/links' };
const LEADS: PathLink = { rotulo: 'Abrir Leads', href: '/leads' };
const CRM: PathLink = { rotulo: 'Abrir Leads do CRM', href: '/leads-crm' };
const SALES: PathLink = { rotulo: 'O que trouxe contato e venda', href: '/visao-geral?ver=publicacoes' };
const ADS: PathLink = { rotulo: 'Ver anúncios em Resultados', href: '/visao-geral?ver=anuncios' };

type Body = Omit<PathStage, 'id' | 'titulo' | 'atalhos'> & { atalhos?: PathLink[] };

/** Igual em todos os canais: quem já é cliente renova pelo site. */
function renewal(resumo: string): Body {
  return {
    resumo,
    acao: 'Monte a lista de quem tem certificado vencendo nos próximos meses e avise antes, com o link de renovação no site; na mesma mensagem, peça uma indicação.',
    porque: 'A pessoa já é cliente, vai precisar renovar, não custa anúncio e pode comprar sozinha no site.',
    comoMedir: [
      'Guarde a data de vencimento de cada venda. Este sistema não tem essa data: ela precisa vir do seu sistema de emissão ou de uma planilha.',
      'Conte quantos venceram no mês e quantos renovaram pelo site.',
      'Quem chegar por indicação vira lead com origem "Indicação".'
    ],
    atalhos: [CRM, LEADS]
  };
}

function paidStages(canal: 'site' | 'loja', rede: AdNetwork): Record<PathStageId, Body> {
  const google = rede === 'google';
  const loja = canal === 'loja';
  return {
    ver: {
      resumo: loja ? `Gente da região vê a loja no ${google ? 'Google e no Mapa' : 'Instagram e no Facebook'}` : google ? 'Quem pesquisa certificado digital no Google' : 'Quem vê o anúncio no Instagram e no Facebook',
      acao: loja
        ? 'Só anuncie a loja depois que o anúncio para o site já estiver rodando, e apenas para a região que consegue chegar até ela.'
        : google
          ? 'Anuncie para quem pesquisa comprar ou renovar certificado digital, levando direto para a compra no site.'
          : 'Anuncie para donos de empresa e quem emite nota, com uma mensagem só (para que serve e como pedir), levando ao site.',
      porque: loja ? 'O site vem primeiro; anúncio de loja para quem está longe gasta verba à toa.' : google ? 'Essa pessoa já está procurando: falta só escolher de quem comprar.' : 'Quem não está procurando precisa entender em poucos segundos se é com ele.',
      comoMedir: [
        google ? 'O Google Ads mostra quantas vezes o anúncio apareceu. Este sistema não lê o Google Ads.' : 'Resultados > Anúncios mostra quantas vezes o anúncio apareceu (conta de anúncios configurada).',
        'Aprove o Plano de anúncios e gere o prompt para o seu agente; a campanha deve nascer pausada.'
      ],
      atalhos: google ? [] : [ADS]
    },
    interesse: {
      resumo: loja ? 'Clica em "como chegar", liga ou abre o WhatsApp' : 'Clica e abre o site',
      acao: loja ? 'No perfil da loja no Google, ponha endereço, horário, telefone e também o link de compra do site.' : 'Mande o clique direto para o produto anunciado, com o botão de comprar à vista no celular.',
      porque: loja ? 'Quem descobre a loja pode preferir comprar sem sair de casa.' : 'Quem clica e não acha o que o anúncio prometeu vai embora na hora.',
      comoMedir: loja
        ? ['O perfil da loja no Google mostra ligações e pedidos de rota.', 'Um link do tipo "Anúncio" conta os cliques até o WhatsApp.']
        : [`No site, ${google ? 'a tag do Google' : 'o Pixel da Meta'} mostra visitas e compras (veja o prompt no fim).`, 'Endereços com UTM dizem de qual campanha veio a visita.'],
      atalhos: loja ? [LINKS] : []
    },
    chama: {
      resumo: loja ? 'Entra na loja ou manda mensagem' : 'Ficou em dúvida e chama no WhatsApp',
      acao: loja
        ? 'Pergunte a todo mundo "como você conheceu a gente?", anote, e quando der mostre como comprar no site.'
        : 'Tire a dúvida no WhatsApp e termine a conversa mandando o link de compra do site.',
      porque: loja ? 'É o único jeito de saber se o anúncio levou gente até a loja, e a próxima compra já pode ser no site.' : 'Cada venda fechada no site custa menos que a feita no atendimento.',
      comoMedir: ['Quem não comprou na hora vira um lead com a origem.', loja ? 'Um código no anúncio, para falar no balcão, ajuda a separar (o código é seu: o sistema não confere).' : 'Um link do tipo "Anúncio" para o WhatsApp manda o código na mensagem.'],
      atalhos: [LEADS]
    },
    compra: {
      resumo: loja ? 'Compra no site; na loja só quando não der' : 'Paga no site',
      acao: loja ? 'Registre cada venda feita na loja no lead ("Fechou" e o valor) e anote por que não foi pelo site.' : 'Faça um pedido de teste do começo ao fim, no celular, e corrija onde travar.',
      porque: loja ? 'Os motivos anotados mostram o que melhorar no site para a venda migrar.' : 'Gente que desiste no meio da compra já custou o anúncio.',
      comoMedir: loja ? ['Lead marcado como "Fechou", com o valor.'] : ['Compare os pedidos pagos no site com as compras marcadas.', 'Venda feita no site não entra sozinha neste painel.'],
      atalhos: loja ? [LEADS, SALES] : [SALES]
    },
    renova: renewal('Renova pelo site antes do vencimento e indica um conhecido')
  };
}

function peopleStages(canal: 'vendedores' | 'contador' | 'afiliado'): Record<PathStageId, Body> {
  if (canal === 'vendedores') {
    return {
      ver: {
        resumo: 'Quem o vendedor alcança: base, região e quem chega dos outros canais',
        acao: 'Dê a cada vendedor uma lista curta por semana: renovações primeiro, depois contatos novos.',
        porque: 'Vendedor sem lista espera o telefone tocar.',
        comoMedir: ['Quantos nomes entraram na lista e quantos foram procurados.'],
        atalhos: [CRM]
      },
      interesse: {
        resumo: 'Responde e quer saber mais',
        acao: 'Combine um roteiro curto (qual certificado, para que vai usar, para quando) que termina no link do site.',
        porque: 'Perguntar antes evita oferecer o produto errado, e o link já encaminha a compra.',
        comoMedir: ['Lead no estágio "Conversando".'],
        atalhos: [LEADS]
      },
      chama: {
        resumo: 'Vira um lead com nome e próxima ação',
        acao: 'Todo contato vira lead, com a origem e a data do próximo retorno.',
        porque: 'Contato sem data de retorno se perde.',
        comoMedir: ['Leads cadastrados. Se veio de um link, informe o código: a origem é preenchida sozinha.'],
        atalhos: [LEADS]
      },
      compra: {
        resumo: 'Compra no site; o vendedor fecha só quando não der',
        acao: 'Toda semana, revise quem está em "Proposta enviada", mande o link do site de novo e ajude a terminar.',
        porque: 'Essas pessoas estão a um passo de comprar, e no site a venda custa menos.',
        comoMedir: ['Lead em "Fechou" ou "Não fechou", com o valor. Anote nas notas se foi pelo site.'],
        atalhos: [LEADS]
      },
      renova: renewal('O vendedor avisa antes do vencimento, com o link do site, e pede indicação')
    };
  }
  const afiliado = canal === 'afiliado';
  const quem = afiliado ? 'afiliado' : 'contador';
  return {
    ver: {
      resumo: afiliado ? 'Possíveis afiliados que você convida' : 'Contadores da região que você convida',
      acao: afiliado ? 'Escreva as regras (quanto, quando e como recebe, o que pode divulgar) e convide poucos para começar.' : 'Liste os contadores que já mandaram algum cliente e convide esses primeiro.',
      porque: afiliado ? 'Sem regra clara, a parceria vira discussão sobre quem vendeu.' : 'Quem já indicou uma vez tem mais chance de aceitar e repetir.',
      comoMedir: ['Quantos foram convidados (anote: o sistema não tem cadastro de parceiros).']
    },
    interesse: {
      resumo: `O ${quem} que aceita a parceria`,
      acao: `Entregue a cada ${quem} um link do site com o código dele.`,
      porque: 'Ele indica do jeito mais fácil, a compra cai no site e a comissão fica garantida.',
      comoMedir: ['O site precisa guardar o código (ou o UTM) junto do pedido: veja as sugestões para o site.', 'Os links criados neste sistema abrem formulário ou WhatsApp, não o site: use-os só quando não der para comprar direto.'],
      atalhos: [LINKS]
    },
    chama: {
      resumo: `O indicado que precisa de ajuda`,
      acao: 'Atenda o indicado com prioridade, tire a dúvida e devolva para o link do site com o mesmo código.',
      porque: 'Se o código se perder no atendimento, o parceiro fica sem a comissão e para de indicar.',
      comoMedir: ['Lead com origem "Indicação" e o nome do parceiro nas notas.'],
      atalhos: [LEADS]
    },
    compra: {
      resumo: 'O indicado compra no site',
      acao: `Confira toda semana os pedidos com código e pague o ${quem} no prazo combinado.`,
      porque: 'É a base para pagar certo e saber quais parceiros valem a pena.',
      comoMedir: ['Pedidos do site com o código.', 'Venda que não passou pelo site: lead em "Fechou" com o valor.', 'O sistema não calcula comissão.'],
      atalhos: [LEADS]
    },
    renova: {
      ...renewal('Renova pelo link do site; o parceiro é reconhecido'),
      acao: `Avise o cliente antes do vencimento com o link do site (mantendo o código, se a regra der comissão na renovação) e agradeça o ${quem}.`,
      porque: 'Parceiro reconhecido indica de novo, e a renovação é uma venda que já tem dono.'
    }
  };
}

/** Os canais sem anúncio ignoram a rede. */
export function salesPath(canal: SalesChannel, rede: AdNetwork): PathStage[] {
  const bodies = canal === 'site' || canal === 'loja' ? paidStages(canal, rede) : peopleStages(canal);
  return PATH_STAGES.map((id) => ({ id, titulo: TITLES[id], ...bodies[id], atalhos: bodies[id].atalhos ?? [] }));
}

export const networkLabel = (rede: AdNetwork) => AD_NETWORK_LABEL[rede];

/** De onde o número saiu. Só se comparam números da mesma fonte. */
export type NumberSource = 'meta' | 'links' | 'leads';

export interface StageNumber {
  fonte: NumberSource;
  valor: number;
  rotulo: string;
}

export interface PathData {
  links: readonly ResultRow[] | null;
  leads: readonly Pick<LeadView, 'origem' | 'estagio'>[] | null;
  /** Totais da conta de anúncios da Meta nos últimos 30 dias. */
  meta: Pick<AdsNumbers, 'impressoes' | 'cliquesNoLink' | 'compras'> | null;
}

export type StageNumbers = Record<PathStageId, StageNumber[]>;

const sum = (values: (number | null)[]): number | null => {
  const known = values.filter((v): v is number => v !== null);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

/** Os números que o sistema tem para cada etapa. Etapa sem nenhum fica vazia ("sem dado"), nunca zero no lugar. */
export function stageNumbers(canal: SalesChannel, rede: AdNetwork, data: PathData): StageNumbers {
  const out: StageNumbers = { ver: [], interesse: [], chama: [], compra: [], renova: [] };
  const put = (id: PathStageId, fonte: NumberSource, valor: number | null | undefined, rotulo: string) => {
    if (valor !== null && valor !== undefined) out[id].push({ fonte, valor, rotulo });
  };

  if (PAID_CHANNELS.includes(canal)) {
    if (rede === 'meta' && data.meta) {
      put('ver', 'meta', data.meta.impressoes, 'vezes que os anúncios da Meta apareceram (30 dias)');
      put('interesse', 'meta', data.meta.cliquesNoLink, 'cliques nos anúncios da Meta (30 dias)');
      if (canal === 'site') put('compra', 'meta', data.meta.compras, 'compras que o Pixel ligou aos anúncios (30 dias)');
    }
    const ads = (data.links ?? []).filter((r) => r.origem === 'anuncio');
    if (ads.length) {
      put('interesse', 'links', ads.reduce((n, r) => n + r.cliques, 0), 'cliques nos links de anúncio (desde a criação)');
      put('chama', 'links', sum(ads.map((r) => r.contatos)), 'contatos pelos links de anúncio');
      put('compra', 'links', sum(ads.map((r) => r.vendas)), 'vendas pelos links de anúncio');
    }
  }

  const leads = data.leads ?? [];
  const indicados = leads.filter((l) => l.origem === 'indicacao');
  if (canal === 'vendedores' && leads.length) {
    put('chama', 'leads', leads.length, 'leads cadastrados (todos os canais)');
    put('compra', 'leads', leads.filter((l) => l.estagio === 'ganho').length, 'leads que fecharam (todos os canais)');
  }
  if (canal === 'contador' && indicados.length) {
    put('chama', 'leads', indicados.length, 'leads por indicação (de qualquer pessoa)');
    put('compra', 'leads', indicados.filter((l) => l.estagio === 'ganho').length, 'indicados que fecharam');
  }
  // Renovação não está no sistema; o que há é quem chegou por indicação
  if (canal !== 'contador' && canal !== 'afiliado' && indicados.length) put('renova', 'leads', indicados.length, 'leads que chegaram por indicação (renovação: sem dado)');

  return out;
}

export interface Loss {
  etapa: PathStageId;
  texto: string;
}

/** A passagem em que proporcionalmente mais gente fica pelo caminho; nulo quando não há o que comparar. */
export function biggestLoss(numbers: StageNumbers): Loss | null {
  let worst: (Loss & { ratio: number }) | null = null;
  // A etapa de renovação fica de fora: indicação não é continuação da venda
  for (let i = 1; i < PATH_STAGES.length - 1; i++) {
    const etapa = PATH_STAGES[i]!;
    for (const now of numbers[etapa]) {
      const before = numbers[PATH_STAGES[i - 1]!].find((n) => n.fonte === now.fonte);
      if (!before || before.valor <= 0 || now.valor >= before.valor) continue;
      const ratio = now.valor / before.valor;
      if (!worst || ratio < worst.ratio) worst = { etapa, ratio, texto: `De ${before.valor} em "${TITLES[PATH_STAGES[i - 1]!]}", ${now.valor} chegaram em "${TITLES[etapa]}".` };
    }
  }
  return worst && { etapa: worst.etapa, texto: worst.texto };
}
