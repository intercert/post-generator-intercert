// O prompt para o agente do dono instalar a marcação e configurar a medição. O sistema não mexe no site nem anuncia.
import { SALES_CHANNEL_LABEL, salesPath, type SalesChannel } from './path';
import { AD_NETWORK_LABEL, type AdBrief, type AdNetwork } from './types';

const SITE_EVENTS: Record<AdNetwork, string> = {
  meta: `PIXEL DA META
- Pixel em todas as páginas: PageView.
- ViewContent na página do produto; InitiateCheckout ao começar a compra; Purchase só com pagamento aprovado, com valor e moeda.
- Lead no envio de formulário e Contact no clique do WhatsApp.
- Avalie a API de Conversões e, se usar, envie o mesmo event_id do navegador para não contar duas vezes.
- Confira cada evento em "Testar eventos" no Gerenciador de Eventos.`,
  google: `TAG DO GOOGLE
- Tag do Google (gtag.js ou Gerenciador de Tags) em todas as páginas, com a codificação automática ligada.
- Conversão "compra" só com pagamento aprovado, com valor, moeda e número do pedido (transaction_id) para não duplicar.
- Conversões separadas para envio de formulário e clique no WhatsApp.
- Confira com o Tag Assistant.`
};

const OFFLINE_TASKS: Record<Exclude<SalesChannel, 'site'>, string> = {
  loja: 'Não há marcação de site para a venda na loja. Monte um jeito simples de anotar "como conheceu" e o código falado no balcão.',
  vendedores: 'Monte o roteiro para os vendedores registrarem o lead com a origem e o código do link, e marcarem a venda com o valor.',
  contador: 'Monte a lista de contadores com o link e o código de cada um, e o roteiro para registrar quem indicou cada venda.',
  afiliado: 'Garanta que o pedido guarde o cupom ou o UTM de cada afiliado e monte a lista de quem usa qual.'
};

export function measurementPrompt({ canal, redes, empresa, brief }: { canal: SalesChannel; redes: readonly AdNetwork[]; empresa: string; brief: AdBrief }): string {
  const nomes = redes.map((r) => AD_NETWORK_LABEL[r]).join(' e ');
  // Só o que o dono informou: o link do site, se houver
  const link = brief.detalhes.find(([k]) => k === 'Link')?.[1];
  const path = salesPath(canal, redes[0]!);
  return [
    `Você é especialista em medição de anúncios (${nomes}). Configure a medição do caminho de venda abaixo.`,
    `REGRAS
- Não publique, ative nem altere anúncio ou verba. Sua tarefa é só a medição.
- Não invente ID de Pixel, ID de conversão, endereço, preço ou resultado. Se faltar, pergunte.
- Antes de mexer no site, explique em linguagem simples o que vai mudar e espere o "sim".
- Não envie dado pessoal em endereço ou UTM. Respeite o aviso de cookies e a LGPD.`,
    [`EMPRESA: ${empresa}`, `OBJETIVO: ${brief.objetivo}`, `CANAL DE VENDA: ${SALES_CHANNEL_LABEL[canal]}`, 'DESTINO PREFERIDO: a compra no site', `SITE: ${link ?? 'pergunte ao dono o endereço'}`].join('\n'),
    `CAMINHO DA VENDA\n${path.map((s, i) => `${i + 1}. ${s.titulo}: ${s.resumo}`).join('\n')}`,
    canal === 'site'
      ? redes.map((r) => SITE_EVENTS[r]).join('\n\n')
      : `MEDIÇÃO DESTE CANAL\n- ${OFFLINE_TASKS[canal]}\n- Se o anúncio levar a uma página sua na internet, instale nela:\n\n${redes.map((r) => SITE_EVENTS[r]).join('\n\n')}`,
    `UTM
- Em todo endereço de anúncio: utm_source (${redes.map((r) => (r === 'meta' ? 'meta' : 'google')).join(' ou ')}), utm_medium=cpc e utm_campaign com o nome da campanha.`,
    `ENTREGA
- O que foi instalado e onde.
- Como o dono confere, passo a passo, com um teste.
- O que ainda não dá para medir, e por quê.`
  ].join('\n\n');
}
