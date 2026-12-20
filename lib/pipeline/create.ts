// Monta o pipeline a partir da estratégia salva. Função pura, sem IA: usa só o que o plano e o pedido do dono trazem.
// O que não foi informado fica vazio; nada é inventado.
import { PIPELINE_LIMITS, type PipelineData } from '@/lib/pipeline/data';
import { clip } from '@/lib/strategy/text';
import type { StrategyView } from '@/lib/strategy/types';

export interface NewPipeline {
  estrategiaId: string;
  titulo: string;
  data: PipelineData;
}

/** Corta sem juntar linhas (a legenda e as mensagens têm quebras). */
const cut = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);
const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

export function pipelineFromStrategy(strategy: StrategyView): NewPipeline {
  const { briefing: brief, camadas } = strategy;
  const L = PIPELINE_LIMITS;
  const adLayer = camadas.find((c) => c.anuncio);
  const ad = adLayer?.anuncio;
  const capture = camadas.find((c) => c.tipo === 'captura');

  const cta = brief.link ? `Acesse ${brief.link}` : brief.canais ? `Fale com a gente: ${brief.canais}` : 'Fale com a gente';

  // Sem anúncio no plano, a legenda sai só do que o dono informou; sem produto, fica em branco para ele escrever
  const fromBrief = brief.produto
    ? [
        sentence(brief.produto),
        brief.preco ? sentence(`Valor: ${brief.preco}`) : '',
        brief.desconto ? sentence(`Condição especial: ${brief.desconto}`) : '',
        brief.prazo ? sentence(`Prazo: ${brief.prazo}`) : '',
        sentence(cta)
      ].filter(Boolean).join('\n')
    : '';

  const prompt = [
    'Arte para um post de Instagram.',
    sentence(`Objetivo: ${brief.intencao}`),
    brief.produto ? sentence(`Produto ou serviço: ${brief.produto}`) : '',
    ad?.conteudo ? sentence(`Cena: ${ad.conteudo}`) : '',
    ad?.publico ? sentence(`Público: ${ad.publico}`) : '',
    brief.preco ? sentence(`Preço informado: ${brief.preco}`) : '',
    brief.desconto ? sentence(`Desconto informado: ${brief.desconto}`) : '',
    brief.prazo ? sentence(`Prazo informado: ${brief.prazo}`) : '',
    'Não escreva preço, desconto, prazo ou link que não esteja neste pedido.'
  ].filter(Boolean).join('\n');

  return {
    estrategiaId: strategy.id,
    titulo: clip(strategy.titulo || brief.intencao, L.titulo),
    data: {
      prompt: cut(prompt, L.prompt),
      postagem: {
        legenda: cut(ad?.legenda || fromBrief, L.legenda),
        cta: cut(cta, L.texto),
        verba: cut(ad?.verba || brief.verba || '', L.texto),
        publico: cut(ad?.publico || adLayer?.publico || camadas[0]?.publico || '', L.texto),
        quando: cut(brief.prazo ? `Dentro do prazo informado: ${brief.prazo}` : '', L.texto)
      },
      captura: {
        onde: cut(capture?.canal || brief.link || brief.canais || '', L.texto),
        campos: (capture?.formulario ?? []).slice(0, L.campos).map((f) => clip(f, L.campo))
      },
      atendimento: {
        mensagens: camadas.flatMap((c) => c.mensagens).slice(0, L.itens),
        objecoes: camadas.flatMap((c) => c.objecoes).slice(0, L.itens)
      },
      resultado: { gasto: null, contatos: null, vendas: null },
      aprovados: [],
      analise: null
    }
  };
}
