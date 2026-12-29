// Passagens do planejamento para a produção: o que uma tela já sabe vai preenchido para a próxima, sem redigitar.
// Funções puras, sem tela nem rede. Só vai o que o dono informou ou o que já está no resultado aberto: campo sem dado
// fica vazio. Nada aqui gera, salva nem publica.
import { FUNNEL_LIMITS } from '@/lib/agents/funnel-types';
import { ENTRY_LIMITS, MAX_POSTS_PER_DAY, freeSlot, type CalendarEntry, type Slot } from '@/lib/calendar';
import type { ResearchIdea } from '@/lib/research/types';
import { campaignHref, type PlanPart } from '@/lib/campaign/steps';
import { clip, oneLine } from '@/lib/strategy/text';
import { STRATEGY_LIMITS, type StrategyLayer, type StrategyView } from '@/lib/strategy/types';
import { layerTheme } from '@/lib/strategy/view';
import { parseNumber } from '@/lib/traffic/calc';
import { TRAFFIC_LIMITS } from '@/lib/traffic/types';
import { VIDEO_LIMITS, type VideoView } from '@/lib/video/types';

const RESEARCH_MARK = ' | Pesquisa de mercado (';
const RESEARCH_LEAD = `${RESEARCH_MARK}contexto, não são dados da empresa): `;
const MIN_CONTEXT = 60;

// A trava contra dado inventado (lib/strategy/guard.ts) trata tudo o que está no pedido como informado pelo dono. Por isso
// frase da pesquisa com preço, percentual, link, data, prazo ou desconto de outros não vai junto.
const MARKET_FACT = /R\$|\breais\b|%|por cento|https?:|www\.|\.com\b|\b\d{1,2}\/\d{1,2}\b|\bdia \d{1,2}\b|descont|promo|cupom|condiç[ãa]o especial|gr[áa]tis|por tempo limitado|últim[ao]s?\b/i;

export const marketContext = (resumo: string): string =>
  oneLine(resumo)
    .split(/(?<=[.!?])\s+/)
    .filter((s) => !MARKET_FACT.test(s))
    .join(' ');

/** O pedido com o que a pesquisa encontrou, dentro do limite de quem vai receber. Sem espaço ou sem resumo, só o pedido. */
export function withResearch(pedido: string, resumo: string, max: number): string {
  const base = clip(pedido, max);
  const context = marketContext(resumo);
  const room = max - base.length - RESEARCH_LEAD.length;
  return context && room >= MIN_CONTEXT ? `${base}${RESEARCH_LEAD}${clip(context, room)}` : base;
}

export const strategyRequest = (pedido: string, resumo: string) => withResearch(pedido, resumo, STRATEGY_LIMITS.intencao);
export const scriptRequest = (pedido: string, resumo: string) => withResearch(pedido, resumo, VIDEO_LIMITS.pedido);

/** A intenção como o dono a escreveu, sem o contexto da pesquisa. */
export const intentOf = (intencao: string): string => intencao.split(RESEARCH_MARK)[0].trim();

// ---------- endereços e leitura do que chega ----------

function href(path: string, values: Record<string, string>): string {
  const query = new URLSearchParams(Object.entries(values).filter(([, v]) => v)).toString();
  return query ? `${path}?${query}` : path;
}

/** Uma parte do Plano da Campanha, com o que chega preenchido. */
const planHref = (parte: PlanPart, extra: Record<string, string>, estrategia?: string) => campaignHref({ passo: 'plano', parte, estrategia, extra });

export const strategyFromResearchHref = (pergunta: string, resumo: string) => planHref('estrategia', { intencao: strategyRequest(pergunta, resumo) });
export const scriptFromResearchHref = (pergunta: string, resumo: string) => href('/roteiros', { pedido: scriptRequest(pergunta, resumo) });

type Layer = Pick<StrategyLayer, 'nome' | 'acao' | 'publico' | 'anuncio'>;
// `id`: quando há, a estratégia continua em foco na tela de destino
type Strategy = Pick<StrategyView, 'briefing'> & { id?: string };

/** Os dados do negócio que o dono informou no pedido, rotulados. */
function informed({ briefing }: Strategy): string[] {
  const { preco, desconto, prazo, link } = briefing;
  return [preco && `Preço: ${preco}`, desconto && `Desconto: ${desconto}`, prazo && `Prazo: ${prazo}`, link && `Link: ${link}`].filter((v): v is string => !!v);
}

const money = (value: string | undefined): string => {
  const n = parseNumber(value);
  return n === null ? '' : n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
};

/** Tráfego pago já preenchido. A verba é só a informada pelo dono, nunca a estimada pela IA; a região ele diz lá. */
export function trafficHref(estrategia: Strategy, layer: Layer): string {
  const { briefing } = estrategia;
  return planHref(
    'anuncio',
    {
      anunciar: clip(briefing.produto || layer.anuncio?.conteudo || intentOf(briefing.intencao), TRAFFIC_LIMITS.anunciar),
      verba: money(briefing.verba),
      preco: money(briefing.preco)
    },
    estrategia.id
  );
}

export function funnelHref(estrategia: Pick<StrategyView, 'briefing' | 'camadas'> & { id?: string }): string {
  const { briefing, camadas } = estrategia;
  const offer = [briefing.produto, ...informed(estrategia).filter((v) => !v.startsWith('Link:'))].filter(Boolean).join('. ');
  const notes = [briefing.link && `Link: ${briefing.link}`, briefing.canais && `Canais de atendimento: ${briefing.canais}`].filter(Boolean).join('. ');
  return planHref(
    'funil',
    {
      objetivo: clip(intentOf(briefing.intencao), FUNNEL_LIMITS.objetivo),
      oferta: clip(offer, FUNNEL_LIMITS.oferta),
      publico: clip(camadas[0]?.publico ?? '', FUNNEL_LIMITS.publico),
      observacoes: clip(notes, FUNNEL_LIMITS.observacoes)
    },
    estrategia.id
  );
}

export const scriptHref = (estrategia: Strategy, layer: Layer): string =>
  href('/roteiros', { pedido: clip([`Vídeo sobre: ${layerTheme(layer)}`, ...informed(estrategia)].join('. '), VIDEO_LIMITS.pedido) });

/** Só os campos presentes no endereço, aparados e no limite; null quando não veio nenhum. */
export function readPrefill<K extends string>(params: URLSearchParams, limits: Record<K, number>): Partial<Record<K, string>> | null {
  const out: Partial<Record<K, string>> = {};
  for (const key of Object.keys(limits) as K[]) {
    const value = (params.get(key) ?? '').trim().slice(0, limits[key]);
    if (value) out[key] = value;
  }
  return Object.keys(out).length > 0 ? out : null;
}

// ---------- dia do Calendário ----------

/** O que vai para um dia do Calendário; a data o dono escolhe. */
export type DayDraft = Pick<CalendarEntry, 'ocasioes' | 'objetivo' | 'detalhes'>;

function dayDraft(tema: string, objetivo: string, detalhes: (string | undefined | false)[]): DayDraft {
  return {
    ocasioes: [clip(tema, ENTRY_LIMITS.ocasiao)].filter(Boolean),
    objetivo: clip(objetivo, ENTRY_LIMITS.objetivo),
    detalhes: clip(detalhes.filter(Boolean).join(' | '), ENTRY_LIMITS.detalhes)
  };
}

export const layerDay = (estrategia: Strategy, layer: Layer): DayDraft =>
  dayDraft(layerTheme(layer), intentOf(estrategia.briefing.intencao), [...informed(estrategia), `Camada: ${layer.nome}`, layer.publico && `Público: ${layer.publico}`, layer.acao]);

export const scriptDay = (roteiro: Pick<VideoView, 'titulo' | 'gancho' | 'chamadaFinal' | 'legenda'>): DayDraft =>
  dayDraft(roteiro.titulo, `Vídeo: ${roteiro.chamadaFinal}`, ['Roteiro completo salvo em Criar post, no modo Roteiro de vídeo', `Gancho: ${roteiro.gancho}`, roteiro.legenda && `Legenda: ${roteiro.legenda}`]);

export const ideaDay = (idea: Pick<ResearchIdea, 'titulo' | 'descricao' | 'objetivo'>): DayDraft => dayDraft(idea.titulo, idea.objetivo, [idea.descricao]);

export const pipelineDay = (titulo: string, post: { cta: string; publico: string; quando: string; legenda: string }): DayDraft =>
  dayDraft(titulo, post.cta, [post.publico && `Público: ${post.publico}`, post.quando && `Quando publicar (sugestão): ${post.quando}`, post.legenda && `Legenda: ${post.legenda}`]);

/** A posição livre do dia escolhido, ou o motivo de não caber. */
export function slotFor(entries: readonly Pick<CalendarEntry, 'date' | 'slot'>[], date: string): { slot: Slot } | { error: string } {
  const slot = freeSlot(entries.filter((e) => e.date === date).map((e) => e.slot));
  return slot ? { slot } : { error: `Esse dia já tem ${MAX_POSTS_PER_DAY} posts. Escolha outra data.` };
}

/** O formato com a proporção mais parecida com a da imagem. */
export function closestFormat<F extends { width: number; height: number }>(formats: readonly F[], width: number, height: number): F {
  const gap = (f: F) => Math.abs(Math.log(f.width / f.height / (width / height)));
  return formats.reduce((best, f) => (gap(f) < gap(best) ? f : best));
}
