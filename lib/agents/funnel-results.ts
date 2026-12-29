// A MEDIÇÃO do funil: para cada peça do Instagram ligada a um post, acha a publicação e a coleta de insights mais recente e
// soma por etapa o que a Meta devolveu. Também conta as peças em cada ponto do caminho (planejada, escrita, ligada,
// publicada) e os leads do funil por estágio. Só LÊ (AD-8) e é por empresa (INV-3).
//
// Puro: os repositórios entram por parâmetro, então os testes não usam banco, rede nem chave de API.
//
// Regra de ouro: número ausente é "Sem dado" (`null`) e nunca vira zero no lugar. Soma-se só o que existe, e cada soma diz
// de quantos posts veio e de quantos faltou. Hoje o token da Meta não tem a permissão `instagram_manage_insights`, então
// alcance e salvamentos muitas vezes faltam e a tela precisa dizer isso com clareza. Os textos de leitura são frases fixas
// escolhidas por faixas (sem IA) e só dizem o que os números mostram, nunca a causa.
import { ApiError } from '@/lib/api-error';
import type { FunnelRepo } from '@/lib/agents/funnel-repo';
import {
  INSIGHTS_PERMISSION_TEXT,
  RESULT_METRICS,
  type FunnelResults,
  type LeadsResult,
  type MetricSum,
  type PieceResult,
  type PieceSituation,
  type ResultBlock,
  type ResultMetric,
  type StageResult
} from '@/lib/agents/funnel-results-types';
import { FUNNEL_STAGES, isInstagramPiece, type FunnelPieceView, type FunnelStage, type FunnelView } from '@/lib/agents/funnel-types';
import type { LeadRepo } from '@/lib/leads/lead-repo';
import { LEAD_STAGES, LEAD_STAGE_LABEL, type LeadStage, type LeadView } from '@/lib/leads/lead-types';
import { listInsights, type InsightListRepo } from '@/lib/publishing/insights';
import type { InsightPostView } from '@/lib/publishing/insights-view';

export interface ResultsDeps {
  funnels: Pick<FunnelRepo, 'find'>;
  /** As publicações da empresa com a última coleta de cada uma (a mesma lista da tela Posts). */
  insights: InsightListRepo;
  leads: Pick<LeadRepo, 'list'>;
}

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;
const num = (n: number) => n.toLocaleString('pt-BR');
const pct = (n: number) => `${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

const keyOf = (date: string, slot: number) => `${date}:${slot}`;

// ---------------------------------------------------------------- uma peça

interface Measured {
  piece: FunnelPieceView;
  result: PieceResult;
}

/** A publicação de cada dia e posição. Se há mais de uma (uma falhou e outra deu certo), vale a publicada mais recentemente. */
function postsByKey(posts: readonly InsightPostView[]): Map<string, InsightPostView> {
  const map = new Map<string, InsightPostView>();
  for (const p of posts) {
    const k = keyOf(p.date, p.slot);
    const current = map.get(k);
    if (!current || new Date(p.publishedAt).getTime() > new Date(current.publishedAt).getTime()) map.set(k, p);
  }
  return map;
}

function measurePiece(piece: FunnelPieceView, posts: Map<string, InsightPostView>): Measured {
  const linked = piece.postDate !== null && piece.postSlot !== null;
  const post = linked ? posts.get(keyOf(piece.postDate as string, piece.postSlot as number)) : undefined;
  const valores = post?.ultima ? post.ultima.valores : null;
  const situacao: PieceSituation = !linked ? 'sem-ligacao' : !post ? 'ligada-sem-publicacao' : valores ? 'publicada-com-numeros' : 'publicada-sem-coleta';
  return {
    piece,
    result: {
      pecaId: piece.id,
      situacao,
      postDate: piece.postDate,
      postSlot: piece.postSlot,
      coletadoEm: post?.ultima ? post.ultima.collectedAt : null,
      valores: valores ? { ...valores } : null
    }
  };
}

// ---------------------------------------------------------------- soma de um conjunto de peças

/** A taxa de interação vira uma faixa em palavras. As faixas são do painel (não uma meta da Meta). */
export function interactionBand(rate: number): string {
  if (rate < 1) return 'baixa, abaixo de 1%';
  if (rate < 3) return 'moderada, de 1% a 3%';
  if (rate < 6) return 'boa, de 3% a 6%';
  return 'alta, de 6% para cima';
}

/** As frases de leitura de um bloco. `escopo` só troca a palavra ("esta etapa" ou "o funil"). */
export function readBlock(b: Omit<ResultBlock, 'leitura'>, escopo: 'etapa' | 'funil'): string {
  const { planejadas, ligadas, publicadas, coletadas } = b.pecas;
  const onde = escopo === 'etapa' ? 'Esta etapa não tem' : 'O funil não tem';
  if (planejadas === 0) return `${onde} peças do Instagram para medir.`;
  if (ligadas === 0) {
    return planejadas === 1
      ? 'A peça do Instagram ainda não está ligada a um post. Ligue-a ao post para ver os números.'
      : `Nenhuma das ${planejadas} peças do Instagram está ligada a um post. Ligue cada peça ao post para ver os números.`;
  }
  if (publicadas === 0) {
    const ligada = ligadas === 1 ? '1 peça está ligada a um post, mas ele ainda não foi publicado' : `${ligadas} peças estão ligadas a posts, mas nenhum deles foi publicado`;
    return `${ligada} no Instagram pelo painel. Os números só chegam depois da publicação.`;
  }
  if (coletadas === 0) {
    return `${plural(publicadas, 'post publicado', 'posts publicados')}, mas os números ainda não foram coletados. Use "Atualizar insights" em Resultados, na aba Publicações.`;
  }

  const parts: string[] = [];
  if (coletadas < publicadas) parts.push(`Só ${coletadas} de ${plural(publicadas, 'post publicado tem', 'posts publicados têm')} números coletados; as somas abaixo contam só esses.`);

  const reach = b.metricas.reach;
  const inter = b.metricas.total_interactions;
  if (reach.total !== null) parts.push(`Alcance somado: ${num(reach.total)}.`);
  else if (b.coletadosSemAlcance > 0) parts.push('A conta ainda não liberou o alcance (falta a permissão de insights).');
  else parts.push('O alcance ainda não veio da Meta.');

  if (inter.total !== null) {
    const base = `${plural(inter.total, 'interação', 'interações')} nos posts com número`;
    parts.push(b.taxaDeInteracao !== null ? `${base}: taxa de ${pct(b.taxaDeInteracao)} do alcance, faixa ${interactionBand(b.taxaDeInteracao)}.` : `${base}. Sem o alcance não dá para calcular a taxa de interação.`);
  } else {
    const likes = b.metricas.likes.total;
    const comments = b.metricas.comments.total;
    if (likes !== null || comments !== null) {
      const bits = [likes !== null ? plural(likes, 'curtida', 'curtidas') : null, comments !== null ? plural(comments, 'comentário', 'comentários') : null].filter(Boolean);
      parts.push(`${bits.join(' e ')} nos posts com número; o total de interações não veio.`);
    } else {
      parts.push('Curtidas, comentários e interações ainda não vieram da Meta.');
    }
  }
  return parts.join(' ');
}

function blockOf(items: readonly Measured[], apoio: number, escopo: 'etapa' | 'funil'): ResultBlock {
  const published = items.filter((m) => m.result.situacao === 'publicada-com-numeros' || m.result.situacao === 'publicada-sem-coleta');
  const metricas = {} as Record<ResultMetric, MetricSum>;
  for (const metric of RESULT_METRICS) {
    let total = 0;
    let comDado = 0;
    for (const m of published) {
      const v = m.result.valores?.[metric];
      if (v != null) {
        total += v;
        comDado += 1;
      }
    }
    metricas[metric] = { total: comDado > 0 ? total : null, comDado, semDado: published.length - comDado };
  }

  // A taxa só usa posts que têm o alcance E as interações (senão dividiria números de posts diferentes)
  let rateReach = 0;
  let rateInter = 0;
  let coletadosSemAlcance = 0;
  for (const m of published) {
    const v = m.result.valores;
    if (!v) continue;
    if (v.reach == null) coletadosSemAlcance += 1;
    if (v.reach != null && v.total_interactions != null) {
      rateReach += v.reach;
      rateInter += v.total_interactions;
    }
  }

  const base = {
    pecas: {
      planejadas: items.length,
      escritas: items.filter((m) => m.piece.requestId !== null).length,
      ligadas: items.filter((m) => m.result.situacao !== 'sem-ligacao').length,
      publicadas: published.length,
      coletadas: published.filter((m) => m.result.situacao === 'publicada-com-numeros').length
    },
    apoio,
    metricas,
    taxaDeInteracao: rateReach > 0 ? (rateInter / rateReach) * 100 : null,
    coletadosSemAlcance
  };
  return { ...base, leitura: readBlock(base, escopo) };
}

// ---------------------------------------------------------------- leads

const emptyByStage = (): Record<LeadStage, number> => ({ novo: 0, conversando: 0, proposta: 0, ganho: 0, perdido: 0 });

/** Os leads do funil por estágio e a taxa de fechamento. Sem leads (ou sem ler a tabela) é "Sem dado". */
export function summarizeLeads(leads: readonly LeadView[] | null, funnelId: string): LeadsResult {
  if (leads === null) return { semDado: true, total: 0, porEstagio: emptyByStage(), taxaDeFechamento: null, leitura: 'Não foi possível ler os leads agora.' };
  const mine = leads.filter((l) => l.funnelId === funnelId);
  const porEstagio = emptyByStage();
  for (const l of mine) porEstagio[l.estagio] += 1;
  if (mine.length === 0) {
    return { semDado: true, total: 0, porEstagio, taxaDeFechamento: null, leitura: 'Nenhum lead cadastrado para este funil ainda. Cadastre os contatos em Leads para ver quantos fecharam.' };
  }
  const decididos = porEstagio.ganho + porEstagio.perdido;
  const taxaDeFechamento = decididos > 0 ? Math.round((porEstagio.ganho / decididos) * 100) : null;
  const lista = LEAD_STAGES.filter((s) => porEstagio[s] > 0)
    .map((s) => `${LEAD_STAGE_LABEL[s]} ${porEstagio[s]}`)
    .join(', ');
  const fecho =
    taxaDeFechamento === null
      ? 'Ninguém foi decidido ainda (fechou ou não fechou), então ainda não há taxa de fechamento.'
      : `Fecharam ${porEstagio.ganho} de ${plural(decididos, 'lead decidido', 'leads decididos')}: taxa de fechamento de ${taxaDeFechamento}%.`;
  return { semDado: false, total: mine.length, porEstagio, taxaDeFechamento, leitura: `${plural(mine.length, 'lead', 'leads')} (${lista}). ${fecho}` };
}

// ---------------------------------------------------------------- o funil todo

/** Monta a medição a partir do que já foi lido. Sem I/O: serve ao servidor e ao teste. `leads` nulo = a leitura falhou. */
export function buildFunnelResults(funnel: FunnelView, posts: readonly InsightPostView[], leads: readonly LeadView[] | null): FunnelResults {
  const byKey = postsByKey(posts);
  const instagram = funnel.pecas.filter((p) => isInstagramPiece(p.tipo)).map((p) => measurePiece(p, byKey));
  const apoioDe = (etapa?: FunnelStage) => funnel.pecas.filter((p) => !isInstagramPiece(p.tipo) && (etapa === undefined || p.etapa === etapa)).length;

  const etapas: StageResult[] = FUNNEL_STAGES.map((etapa) => {
    const items = instagram.filter((m) => m.piece.etapa === etapa);
    return { etapa, ...blockOf(items, apoioDe(etapa), 'etapa'), porPeca: items.map((m) => m.result) };
  });
  const total = blockOf(instagram, apoioDe(), 'funil');
  const faltaPermissao = total.coletadosSemAlcance > 0;
  return {
    funilId: funnel.id,
    etapas,
    total,
    leads: summarizeLeads(leads, funnel.id),
    faltaPermissao,
    explicacaoPermissao: faltaPermissao ? INSIGHTS_PERMISSION_TEXT : null
  };
}

/** A medição de um funil da empresa. Funil de outra empresa, ou que não existe, é 404 (INV-3). */
export async function getFunnelResults(deps: ResultsDeps, workspaceId: string, funnelId: string): Promise<FunnelResults> {
  const funnel = await deps.funnels.find(workspaceId, funnelId);
  if (!funnel) throw new ApiError('Funil não encontrado.', 404);
  const posts = await listInsights(deps.insights, workspaceId);
  // A tabela de leads é a mais nova: se ainda não foi criada ou falhou, a medição das peças segue e os leads ficam "Sem dado"
  let leads: LeadView[] | null = null;
  try {
    leads = await deps.leads.list(workspaceId, { funnelId });
  } catch (error) {
    console.error('Não foi possível ler os leads do funil:', error);
  }
  return buildFunnelResults(funnel, posts, leads);
}
