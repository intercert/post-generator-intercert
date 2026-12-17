// Os FATOS do Analista: números do período da Visão geral e do período anterior, sem IA. Função pura (sem Next, sem banco,
// sem rede): serve ao servidor, ao teste e à explicação determinística. Regra de ouro: métrica que a Meta não devolveu é
// `semDado` e nunca vira zero. Com o token atual alcance e visualizações são "sem dado", e o Analista diz isso.
import { addDays, longLabel, PERIOD_DAYS, shortLabel, type MetricBlock, type OverviewResponse, type PeriodId } from '@/lib/account-view';
import { basicInteractions, buildActivity, type ActivityView } from '@/lib/activity-view';
import { formatDelta, formatInt } from '@/lib/format-number';
import { POST_KIND_LABELS, POST_KIND_OF_TIPO, type MediaPostView, type PostKind } from '@/lib/publishing/media-view';
import { topPostsFromMedia } from '@/lib/top-posts';
import type { AnalysisPeriod, Fact, FactGroup } from '@/lib/agents/analyst-types';

export interface FactsBundle {
  periodo: AnalysisPeriod;
  fatos: Fact[];
  /** O token não tem a permissão de insights: alcance, visualizações e público ficam sem dado. */
  faltaPermissao: boolean;
}

/** O período como a Visão geral o define: termina ontem (São Paulo) e o anterior vem logo antes, do mesmo tamanho. */
export function periodWindow(id: PeriodId, today: string): AnalysisPeriod {
  const dias = PERIOD_DAYS[id];
  const ate = addDays(today, -1);
  const anteriorAte = addDays(ate, -dias);
  return { id, dias, desde: addDays(ate, -(dias - 1)), ate, anteriorDesde: addDays(anteriorAte, -(dias - 1)), anteriorAte };
}

export const PERMISSION_EXPLANATION =
  'O token do Instagram ainda não tem a permissão de insights da Meta (instagram_manage_insights); com ela, esse número aparece depois da próxima coleta.';

// ---------------------------------------------------------------- frases

const percentOf = (current: number | null, previous: number | null): number | null => (current === null || previous === null || previous <= 0 ? null : ((current - previous) / previous) * 100);

/** "(antes: 9, +33%)", "(antes: 9)" ou "" quando não há período anterior para comparar. */
function compare(previous: number | null, variacao: number | null, withPrevious = true): string {
  const parts: string[] = [];
  if (withPrevious && previous !== null) parts.push(`antes: ${formatInt(previous)}`);
  if (variacao !== null) parts.push(`${formatDelta(variacao)} contra o período anterior`);
  return parts.length > 0 ? ` (${parts.join(', ')})` : '';
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const dayWithArticle = (dayName: string) => (dayName === 'sábado' || dayName === 'domingo' ? `no ${dayName}` : `na ${dayName}`);

/** Tira e-mail, telefone, link e @ de um texto de post antes de ele ir para a IA: nenhum dado pessoal sai daqui. */
export function maskPersonalData(text: string): string {
  return text
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ')
    .replace(/@[\w.]+/g, ' ')
    .replace(/\+?\(?\d{2,3}\)?[\s.-]?\d{4,5}[\s.-]?\d{4}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

const clip = (s: string, max: number) => (s.length > max ? `${s.slice(0, max).trimEnd()}…` : s);

// ---------------------------------------------------------------- construtores de fato

interface FactInit {
  id: string;
  grupo: FactGroup;
  rotulo: string;
  valor: number | null;
  anterior?: number | null;
  variacaoPercent?: number | null;
  detalhe?: string | null;
  /** A frase quando há dado. */
  frase: (valor: number) => string;
  /** A frase quando falta dado. */
  semDado: string;
}

function fact(init: FactInit): Fact {
  const has = init.valor !== null;
  return {
    id: init.id,
    grupo: init.grupo,
    rotulo: init.rotulo,
    valor: init.valor,
    anterior: has ? (init.anterior ?? null) : null,
    variacaoPercent: has ? (init.variacaoPercent ?? null) : null,
    semDado: !has,
    detalhe: has ? (init.detalhe ?? null) : null,
    frase: has ? init.frase(init.valor as number) : init.semDado
  };
}

function metricFact(id: string, rotulo: string, nome: string, block: MetricBlock, dias: number, faltaPermissao: boolean): Fact {
  const why = faltaPermissao ? PERMISSION_EXPLANATION : 'A Meta não devolveu esse número neste período.';
  return fact({
    id,
    grupo: 'alcance',
    rotulo,
    valor: block.total,
    anterior: block.previousTotal,
    variacaoPercent: block.deltaPercent,
    frase: (v) => `${nome}: ${formatInt(v)} nos últimos ${dias} dias${compare(block.previousTotal, block.deltaPercent)}.`,
    semDado: `${nome}: sem dado. ${why}`
  });
}

/** Maior sequência de dias seguidos sem post (zero em `porDia`). */
export function longestGap(porDia: readonly number[]): number {
  let best = 0;
  let run = 0;
  for (const n of porDia) {
    run = n === 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

const daysWithoutPosts = (porDia: readonly number[]) => porDia.filter((n) => n === 0).length;

/** Dia (YYYY-MM-DD) em São Paulo de um instante ISO; nulo se não for uma data. */
function saoPauloDayOf(iso: string): string | null {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? new Date(ms - 3 * 60 * 60 * 1000).toISOString().slice(0, 10) : null;
}

const KIND_ORDER: readonly PostKind[] = ['reel', 'feed', 'carrossel'];

/** O formato com mais curtidas e comentários por post no período; precisa de dois formatos com dado para comparar. */
function bestFormat(posts: readonly MediaPostView[], periodo: AnalysisPeriod): { kind: PostKind; average: number } | { motivo: string } {
  const sums = new Map<PostKind, { sum: number; count: number }>();
  for (const post of posts) {
    const day = saoPauloDayOf(post.publishedAt);
    const value = basicInteractions(post);
    if (!day || value === null || day < periodo.desde || day > periodo.ate) continue;
    const kind = POST_KIND_OF_TIPO[post.tipo];
    const entry = sums.get(kind) ?? { sum: 0, count: 0 };
    sums.set(kind, { sum: entry.sum + value, count: entry.count + 1 });
  }
  if (sums.size === 0) return { motivo: 'Nenhum post do período tem curtidas ou comentários coletados.' };
  if (sums.size === 1) return { motivo: 'Só um formato foi publicado no período: não há com o que comparar.' };
  let best: { kind: PostKind; average: number } | null = null;
  for (const kind of KIND_ORDER) {
    const entry = sums.get(kind);
    if (!entry) continue;
    const average = entry.sum / entry.count;
    if (!best || average > best.average) best = { kind, average };
  }
  return best as { kind: PostKind; average: number };
}

// ---------------------------------------------------------------- os fatos do período

export interface FactsInput {
  /** A visão geral do período (a mesma que a tela mostra): conta, alcance, seguidores, público. */
  overview: OverviewResponse;
  /** Os posts coletados da conta (qualquer período: o filtro é feito aqui). */
  posts: readonly MediaPostView[];
  /** Hoje (YYYY-MM-DD, São Paulo). O período termina ontem. */
  today: string;
}

/** Monta os fatos do período contra o anterior. Tudo o que não veio da Meta sai como `semDado`, nunca como zero. */
export function buildFacts({ overview, posts, today }: FactsInput): FactsBundle {
  const periodo = periodWindow(overview.periodo, today);
  const dias = periodo.dias;
  const atual: ActivityView = buildActivity(posts, periodo.id, today);
  // O período anterior é "o período que terminou há `dias` dias": a mesma conta, com o hoje deslocado
  const anterior: ActivityView = buildActivity(posts, periodo.id, addDays(today, -dias));
  const hasPosts = atual.hasPosts;
  const faltaPermissao = overview.faltaPermissao;
  const noPosts = 'O painel ainda não guardou os posts desta conta.';
  const facts: Fact[] = [];

  // -- conta
  facts.push(
    fact({
      id: 'seguidores-total',
      grupo: 'conta',
      rotulo: 'Seguidores',
      valor: overview.followers.total,
      frase: (v) => `A conta tem ${formatInt(v)} seguidores.`,
      semDado: 'Seguidores: sem dado (a Meta não devolveu o total).'
    }),
    fact({
      id: 'seguidores-novos',
      grupo: 'conta',
      rotulo: 'Seguidores novos',
      valor: overview.followers.gained,
      variacaoPercent: overview.followers.deltaPercent,
      frase: (v) => `A conta ganhou ${formatInt(v)} ${plural(v, 'seguidor novo', 'seguidores novos')} nos últimos ${dias} dias${compare(null, overview.followers.deltaPercent)}.`,
      semDado: `Seguidores novos: sem dado neste período. ${faltaPermissao ? PERMISSION_EXPLANATION : 'A Meta não devolveu esse número.'}`
    })
  );

  // -- publicações
  const pub = (id: string, rotulo: string, cur: number | null, prev: number | null, singular: string, pluralWord: string) =>
    fact({
      id,
      grupo: 'publicacoes',
      rotulo,
      valor: hasPosts ? cur : null,
      anterior: prev,
      variacaoPercent: percentOf(cur, prev),
      frase: (v) => `${rotulo}: ${formatInt(v)} ${plural(v, singular, pluralWord)} nos últimos ${dias} dias${compare(prev, percentOf(cur, prev))}.`,
      semDado: `${rotulo}: sem dado. ${noPosts}`
    });
  facts.push(
    pub('publicacoes', 'Publicações', atual.publicados.total, anterior.publicados.total, 'post', 'posts'),
    pub('publicacoes-reels', 'Reels', atual.publicados.reels, anterior.publicados.reels, 'reel', 'reels'),
    pub('publicacoes-feed', 'Posts de feed', atual.publicados.feed, anterior.publicados.feed, 'post', 'posts'),
    pub('publicacoes-carrosseis', 'Carrosséis', atual.publicados.carrosseis, anterior.publicados.carrosseis, 'carrossel', 'carrosséis')
  );

  // -- engajamento nos posts (curtidas e comentários da listagem; valem sem a permissão de insights)
  const eng = (id: string, rotulo: string, cur: number | null, prev: number | null, noun: string) =>
    fact({
      id,
      grupo: 'engajamento',
      rotulo,
      valor: hasPosts ? cur : null,
      anterior: hasPosts ? prev : null,
      variacaoPercent: percentOf(cur, prev),
      frase: (v) => `${rotulo}: ${formatInt(v)} ${noun} nos posts publicados nos últimos ${dias} dias${compare(prev, percentOf(cur, prev))}.`,
      semDado: `${rotulo}: sem dado. ${hasPosts ? 'A Meta não devolveu esse número nos posts do período.' : noPosts}`
    });
  facts.push(
    eng('curtidas', 'Curtidas', atual.curtidas.total, anterior.curtidas.total, 'curtidas'),
    eng('comentarios', 'Comentários', atual.comentarios.total, anterior.comentarios.total, 'comentários'),
    eng('interacoes', 'Interações (curtidas e comentários)', atual.interacoes.total, anterior.interacoes.total, 'interações'),
    fact({
      id: 'interacoes-por-post',
      grupo: 'engajamento',
      rotulo: 'Interações por post',
      valor: hasPosts ? atual.interacoes.mediaPorPost : null,
      anterior: anterior.interacoes.mediaPorPost,
      variacaoPercent: percentOf(atual.interacoes.mediaPorPost, anterior.interacoes.mediaPorPost),
      frase: (v) => `Cada post rendeu em média ${formatInt(v)} curtidas e comentários${compare(anterior.interacoes.mediaPorPost, percentOf(atual.interacoes.mediaPorPost, anterior.interacoes.mediaPorPost))}.`,
      semDado: `Interações por post: sem dado. ${hasPosts ? 'Nenhum post do período tem curtidas ou comentários coletados.' : noPosts}`
    })
  );

  // -- alcance da conta (precisa da permissão de insights)
  facts.push(
    metricFact('alcance', 'Alcance', 'Alcance da conta', overview.reach, dias, faltaPermissao),
    metricFact('visualizacoes', 'Visualizações', 'Visualizações da conta', overview.views, dias, faltaPermissao),
    metricFact('visitas-ao-perfil', 'Visitas ao perfil', 'Visitas ao perfil', overview.profileViews, dias, faltaPermissao),
    metricFact('interacoes-da-conta', 'Interações da conta', 'Interações da conta', overview.interactions, dias, faltaPermissao)
  );

  // -- melhores formato, dia e horário
  const format = hasPosts ? bestFormat(posts, periodo) : { motivo: noPosts };
  facts.push(
    fact({
      id: 'melhor-formato',
      grupo: 'melhores',
      rotulo: 'Melhor formato',
      valor: 'kind' in format ? Math.round(format.average) : null,
      detalhe: 'kind' in format ? POST_KIND_LABELS[format.kind] : null,
      frase: (v) => `O formato que mais rendeu no período foi ${'kind' in format ? POST_KIND_LABELS[format.kind] : ''}: em média ${formatInt(v)} curtidas e comentários por post.`,
      semDado: `Melhor formato: sem dado. ${'motivo' in format ? format.motivo : ''}`
    })
  );
  const peak = atual.horarios?.peak ?? null;
  facts.push(
    fact({
      id: 'melhor-dia-horario',
      grupo: 'melhores',
      rotulo: 'Melhor dia e horário para postar',
      valor: peak ? peak.people : null,
      detalhe: peak ? `${peak.dayName}, a partir das ${peak.band}` : null,
      frase: (v) => `Os posts publicados ${dayWithArticle(peak?.dayName ?? '')}, a partir das ${peak?.band ?? ''}, renderam mais nos últimos 90 dias: em média ${formatInt(v)} curtidas e comentários por post.`,
      semDado: 'Melhor dia e horário: sem dado. São precisos pelo menos 5 posts com curtidas ou comentários nos últimos 90 dias.'
    }),
    fact({
      id: 'melhor-horario-online',
      grupo: 'melhores',
      rotulo: 'Horário com mais seguidores online',
      valor: overview.online ? overview.online.average : null,
      detalhe: overview.online ? overview.online.best : null,
      frase: (v) => `Os seguidores ficam mais online entre ${overview.online?.best ?? ''}, com média de ${formatInt(v)} seguidores nesse intervalo.`,
      semDado: `Horário com mais seguidores online: sem dado. ${faltaPermissao ? PERMISSION_EXPLANATION : 'A leitura do público é semanal e só existe para contas com 100 seguidores ou mais.'}`
    })
  );

  // -- posts em destaque
  const top = topPostsFromMedia(posts, periodo.id, today).slice(0, 3);
  if (top.length === 0) {
    facts.push(
      fact({
        id: 'destaque-1',
        grupo: 'destaques',
        rotulo: 'Post em destaque',
        valor: null,
        frase: () => '',
        semDado: hasPosts ? 'Posts em destaque: nenhum post do período tem alcance ou interações para destacar.' : `Posts em destaque: sem dado. ${noPosts}`
      })
    );
  } else {
    top.forEach((post, index) => {
      const title = clip(maskPersonalData(post.title), 60);
      facts.push(
        fact({
          id: `destaque-${index + 1}`,
          grupo: 'destaques',
          rotulo: `Post em destaque ${index + 1}`,
          valor: post.value,
          detalhe: `${post.kind} de ${post.date}: “${title}”`,
          frase: (v) => `Post em destaque ${index + 1}: ${post.kind} de ${post.date}, “${title}”, com ${formatInt(v)} ${post.metric}.`,
          semDado: ''
        })
      );
    });
  }

  // -- frequência
  const gap = longestGap(atual.publicados.porDia);
  const idle = daysWithoutPosts(atual.publicados.porDia);
  const idlePrevious = hasPosts ? daysWithoutPosts(anterior.publicados.porDia) : null;
  facts.push(
    fact({
      id: 'dias-sem-postar',
      grupo: 'frequencia',
      rotulo: 'Dias sem postar',
      valor: hasPosts ? idle : null,
      anterior: idlePrevious,
      variacaoPercent: percentOf(idle, idlePrevious),
      detalhe: hasPosts ? `maior intervalo seguido: ${gap} ${plural(gap, 'dia', 'dias')}` : null,
      frase: (v) =>
        v === 0
          ? `Houve post em todos os ${dias} dias do período.`
          : `Ficou ${formatInt(v)} dos ${dias} dias sem publicar${idlePrevious !== null ? ` (antes: ${formatInt(idlePrevious)})` : ''}; o maior intervalo seguido foi de ${gap} ${plural(gap, 'dia', 'dias')}.`,
      semDado: `Dias sem postar: sem dado. ${noPosts}`
    })
  );

  return { periodo, fatos: facts, faltaPermissao };
}

// ---------------------------------------------------------------- leitura em frases (explicação sem IA)

/** O período em português: "17/11 a 16/12". */
export function periodLabel(periodo: Pick<AnalysisPeriod, 'desde' | 'ate'>): string {
  return `${shortLabel(periodo.desde)} a ${shortLabel(periodo.ate)}`;
}

/** O período com ano: "17/11/2026 a 16/12/2026". */
export function periodLabelLong(periodo: Pick<AnalysisPeriod, 'desde' | 'ate'>): string {
  return `${longLabel(periodo.desde)} a ${longLabel(periodo.ate)}`;
}

/** Os fatos com dado de verdade: o mínimo para a análise valer a pena. */
export function hasEnoughData(fatos: readonly Fact[]): boolean {
  const core = ['seguidores-total', 'seguidores-novos', 'publicacoes', 'curtidas', 'comentarios', 'alcance', 'visualizacoes'];
  return fatos.some((f) => core.includes(f.id) && !f.semDado);
}

/**
 * A explicação sem IA: só os números do período em frases prontas, sem causa nem hipótese. Vale quando a IA não está
 * configurada, falhou ou respondeu algo que não passou na conferência.
 */
export function deterministicSummary(bundle: FactsBundle): string {
  const byId = new Map(bundle.fatos.map((f) => [f.id, f]));
  const known = (id: string) => {
    const f = byId.get(id);
    return f && !f.semDado ? f.frase : null;
  };
  const sentences = [known('publicacoes'), known('interacoes'), known('seguidores-novos') ?? known('seguidores-total'), known('alcance')].filter((s): s is string => s !== null);
  if (sentences.length === 0) return `Ainda não há números suficientes de ${periodLabel(bundle.periodo)} para analisar.`;
  const missing = bundle.fatos.filter((f) => f.semDado && (f.id === 'alcance' || f.id === 'visualizacoes'));
  if (missing.length > 0) {
    sentences.push(
      bundle.faltaPermissao
        ? `Alcance e visualizações estão sem dado: ${PERMISSION_EXPLANATION.charAt(0).toLowerCase()}${PERMISSION_EXPLANATION.slice(1)}`
        : 'Alcance e visualizações estão sem dado: a Meta não devolveu esses números neste período.'
    );
  }
  return `De ${periodLabel(bundle.periodo)}: ${sentences.join(' ')}`;
}
