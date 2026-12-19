// Como cada coisa que um agente produziu aparece na caixa de Aprovações: rótulos, resumo curto e o conteúdo completo em
// forma pronta para mostrar. Puro (sem React, banco nem rede): a tela e as rotas usam o mesmo arquivo.
//
// O `output` de uma tarefa é JSON livre guardado pelo agente que a fez. Aqui ele é lido com tolerância: campo ausente ou
// fora do formato vira vazio, nunca erro, porque o que está no banco pode ter vindo de uma versão mais antiga do agente.
import { readSlides, slideLines } from '@/lib/agents/carousel';
import type { CarouselView } from '@/lib/agents/art-types';
import { presentArt } from '@/lib/agents/art-view';
import { readFunnelTask } from '@/lib/agents/funnel-task';
import { FUNNEL_STAGE_LABEL } from '@/lib/agents/funnel-types';
import { presentPublication } from '@/lib/agents/publication-view';
import { KIND_LABELS, SEVERITY_LABELS, VERDICT_HEADLINES, VERDICT_LABELS, countsLine, orderPoints } from '@/app/_home/review-view';
import { POINT_KINDS, REVIEW_VERDICTS, SEVERITIES, type BrandReview, type ReviewPoint, type ReviewVerdict, type Severity } from '@/lib/agents/brand-review-types';
import { SUGGESTION_FORMAT_LABELS, normalizeFormat } from '@/lib/agents/suggestion-format';
import type { SuggestionView } from '@/lib/agents/suggestions';
import type { TaskKind } from '@/lib/agents/task-types';
import { formatDay, isValidDate, parseSlot, type Slot } from '@/lib/calendar';

export const TASK_KIND_LABEL: Record<TaskKind, string> = { pauta: 'Pauta', post: 'Post', revisao: 'Revisão', plano: 'Plano', arte: 'Arte', publicacao: 'Publicação', analise: 'Análise', funil: 'Funil' };

/** Tamanho máximo do resumo que aparece no cartão. */
export const SUMMARY_MAX = 140;

const asObject = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const asText = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const asTextList = (v: unknown): string[] => (Array.isArray(v) ? v.map(asText).filter(Boolean) : []);

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Corta em `max` caracteres, em espaço quando der, com reticências. */
export function clip(text: string, max = SUMMARY_MAX): string {
  const t = oneLine(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Parecer do Revisor
// ---------------------------------------------------------------------------------------------------------------------

/** O parecer do Revisor como a tela o mostra (rótulos já em português, pontos do mais grave ao mais leve). */
export interface InboxReview {
  veredito: ReviewVerdict;
  vereditoRotulo: string;
  manchete: string;
  parecer: string;
  contagem: string;
  pontos: Array<{ gravidade: Severity; gravidadeRotulo: string; tipoRotulo: string; trecho: string; motivo: string; sugestao: string | null }>;
}

function readPoint(raw: unknown): ReviewPoint | null {
  const p = asObject(raw);
  if (!p) return null;
  const tipo = POINT_KINDS.find((k) => k === p.tipo);
  const gravidade = SEVERITIES.find((s) => s === p.gravidade);
  const motivo = asText(p.motivo);
  if (!tipo || !gravidade || !motivo) return null;
  return { tipo, gravidade, trecho: asText(p.trecho), motivo, sugestao: typeof p.sugestao === 'string' && p.sugestao.trim() ? p.sugestao.trim() : null };
}

/** Lê um parecer do Revisor guardado no JSON da tarefa; null se não houver um veredito válido. */
export function readReview(raw: unknown): BrandReview | null {
  const r = asObject(raw);
  if (!r) return null;
  const veredito = REVIEW_VERDICTS.find((v) => v === r.veredito);
  if (!veredito) return null;
  const pontos = (Array.isArray(r.pontos) ? r.pontos : []).map(readPoint).filter((p): p is ReviewPoint => p !== null);
  const ia = asObject(r.ia);
  return {
    veredito,
    pontos,
    parecer: asText(r.parecer),
    ia: { usada: ia?.usada === true, provider: asText(ia?.provider) || null, model: asText(ia?.model) || null, aviso: asText(ia?.aviso) || null }
  };
}

export function reviewView(review: BrandReview): InboxReview {
  return {
    veredito: review.veredito,
    vereditoRotulo: VERDICT_LABELS[review.veredito],
    manchete: VERDICT_HEADLINES[review.veredito],
    parecer: review.parecer,
    contagem: countsLine(review.pontos),
    pontos: orderPoints(review.pontos).map((p) => ({
      gravidade: p.gravidade,
      gravidadeRotulo: SEVERITY_LABELS[p.gravidade],
      tipoRotulo: KIND_LABELS[p.tipo],
      trecho: p.trecho,
      motivo: p.motivo,
      sugestao: p.sugestao
    }))
  };
}

/** "Revisor: Ajustar (2 pontos)". */
export function reviewLine(review: BrandReview): string {
  const n = review.pontos.length;
  return `Revisor: ${VERDICT_LABELS[review.veredito]}${n > 0 ? ` (${n} ${n === 1 ? 'ponto' : 'pontos'})` : ''}`;
}

// ---------------------------------------------------------------------------------------------------------------------
// Rascunho de um post
// ---------------------------------------------------------------------------------------------------------------------

/** O texto do post que o agente deixou na tarefa. Tudo opcional: o que o agente não preencheu fica vazio. */
export interface PostDraft {
  titulo: string;
  legenda: string;
  subtitulo: string;
  eyebrow: string;
  itens: string[];
  cta: string;
  hashtags: string[];
  /** O assunto do post, quando o agente o guardou à parte. */
  tema: string;
  formato: string;
  /** Uma linha por slide do carrossel; vazio nos outros formatos. */
  slides: string[];
  /** O dia do calendário a que o post pertence, se houver. */
  data: string | null;
  slot: Slot;
}

/**
 * Lê o rascunho de `output`. O texto vem em `output.texto` (ou `rascunho`); um agente que guardou `titulo`/`legenda` direto
 * na raiz também é aceito.
 */
export function readPostDraft(output: unknown): PostDraft {
  const root = asObject(output) ?? {};
  const text = asObject(root.texto) ?? asObject(root.rascunho) ?? root;
  const data = asText(root.data) || asText(text.data);
  return {
    titulo: asText(text.titulo),
    legenda: asText(text.legenda),
    subtitulo: asText(text.subtitulo),
    eyebrow: asText(text.eyebrow),
    itens: asTextList(text.itens),
    cta: asText(text.cta),
    hashtags: asTextList(text.hashtags),
    tema: asText(root.tema) || asText(text.tema),
    formato: asText(root.formato) || asText(text.formato),
    slides: slideLines(readSlides(text.slides ?? root.slides)),
    data: isValidDate(data) ? data : null,
    slot: parseSlot(root.slot ?? text.slot) ?? 1
  };
}

/** O parecer do Revisor que acompanha o rascunho (`output.parecer` ou `output.revisao`). */
export function readDraftReview(output: unknown): BrandReview | null {
  const root = asObject(output);
  return root ? (readReview(root.parecer) ?? readReview(root.revisao) ?? readReview(root.review)) : null;
}

/** Resumo do cartão de um post: o começo da legenda (ou do título) e o veredito do Revisor. */
export function summarizePost(draft: PostDraft, review: BrandReview | null): string {
  const body = draft.legenda || draft.titulo || draft.tema;
  const parts = [body ? clip(body, review ? 90 : SUMMARY_MAX) : 'Rascunho sem texto.', review ? reviewLine(review) : 'Sem parecer do Revisor'];
  return parts.join(' · ');
}

export interface InboxField {
  rotulo: string;
  valor: string;
}

const field = (rotulo: string, valor: string): InboxField[] => (valor ? [{ rotulo, valor }] : []);

function postFields(d: PostDraft): InboxField[] {
  return [
    ...field('Assunto', d.tema),
    ...field('Formato', d.formato),
    ...field('Chamada', d.eyebrow),
    ...field('Título', d.titulo),
    ...field('Subtítulo', d.subtitulo),
    ...field('Itens', d.itens.map((i) => `• ${i}`).join('\n')),
    ...field('Chamada para ação', d.cta),
    ...field(`Slides (${d.slides.length})`, d.slides.join('\n')),
    ...field('Legenda', d.legenda),
    ...field('Hashtags', d.hashtags.join(' ')),
    ...field('Dia no calendário', d.data ? formatDay(d.data, true) : '')
  ];
}

/** Rótulo de uma chave qualquer: "melhor_horario" vira "Melhor horario". */
function labelOfKey(key: string): string {
  const t = key.replace(/[_-]+/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : key;
}

const MAX_GENERIC_FIELDS = 12;
const MAX_FIELD_TEXT = 4000;

/** Sem formato conhecido: mostra os textos e as listas de textos da raiz do JSON, um campo por chave. */
export function genericFields(output: unknown): InboxField[] {
  const root = asObject(output);
  if (!root) return typeof output === 'string' && output.trim() ? [{ rotulo: 'Resultado', valor: output.trim().slice(0, MAX_FIELD_TEXT) }] : [];
  const fields: InboxField[] = [];
  for (const [key, value] of Object.entries(root)) {
    if (fields.length >= MAX_GENERIC_FIELDS) break;
    if (typeof value === 'string' && value.trim()) fields.push({ rotulo: labelOfKey(key), valor: value.trim().slice(0, MAX_FIELD_TEXT) });
    else if (typeof value === 'number' || typeof value === 'boolean') fields.push({ rotulo: labelOfKey(key), valor: String(value) });
    else if (Array.isArray(value) && asTextList(value).length > 0) fields.push({ rotulo: labelOfKey(key), valor: asTextList(value).map((i) => `• ${i}`).join('\n').slice(0, MAX_FIELD_TEXT) });
  }
  return fields;
}

/** Uma pauta guardada numa tarefa: a lista de propostas (`propostas`, `itens` ou `sugestoes`), uma por linha. */
function pautaFields(output: unknown): InboxField[] {
  const root = asObject(output);
  const list = root ? (root.propostas ?? root.sugestoes ?? root.itens) : null;
  if (!Array.isArray(list)) return genericFields(output);
  const lines = list
    .map((raw) => {
      const p = asObject(raw);
      if (!p) return asText(raw);
      const date = asText(p.date) || asText(p.data);
      const fmt = normalizeFormat(p.formato);
      const tema = asText(p.tema) || asText(p.titulo);
      return [date && isValidDate(date) ? formatDay(date) : date, tema, fmt ? `(${SUGGESTION_FORMAT_LABELS[fmt]})` : ''].filter(Boolean).join(' · ');
    })
    .filter(Boolean);
  return lines.length > 0 ? [{ rotulo: `Posts propostos (${lines.length})`, valor: lines.map((l) => `• ${l}`).join('\n').slice(0, MAX_FIELD_TEXT) }, ...genericFields({ resumo: root?.resumo })] : genericFields(output);
}

/** O conteúdo completo de um item da caixa, pronto para a gaveta de detalhe. */
export interface InboxContent {
  campos: InboxField[];
  revisao: InboxReview | null;
  /** Por que o agente propôs isto (a justificativa do Estrategista). */
  justificativa: string | null;
  /** A miniatura de uma arte (endereço da rota de imagem do post); só a tarefa `arte` preenche. */
  imagem?: { src: string; alt: string };
  /** Os slides de um carrossel; só a tarefa `arte` preenche. */
  carrossel?: CarouselView;
}

/** O que o dono pode ajustar antes de aprovar; os valores são os de partida do formulário. */
export type InboxEditable =
  | { tipo: 'sugestao'; valores: { tema: string; formato: string; objetivo: string; date: string } }
  | { tipo: 'post'; valores: { titulo: string; legenda: string } }
  | { tipo: 'publicacao'; valores: { quando: string } };

export interface TaskPresentation {
  resumo: string;
  conteudo: InboxContent;
  editavel: InboxEditable | null;
  /** 'Abrir no Criar post' quando o rascunho tem um dia do calendário; os outros usam `/`. */
  href: string | null;
}

/**
 * Um funil na caixa: o resumo da jornada e um campo por etapa (objetivo, mensagem, métrica e dias), lidos do retrato que a
 * tarefa guarda (sem confiar nele: o que faltar some). O endereço abre o funil, onde o dono vê as peças e ajusta antes de aprovar.
 */
export function presentFunnel(titulo: string, output: unknown): TaskPresentation {
  const task = readFunnelTask(output);
  const total = task.totalPecas !== null ? `${task.totalPecas} ${task.totalPecas === 1 ? 'peça' : 'peças'} em ${task.etapas.length || 4} etapas` : '';
  const stages: InboxField[] = task.etapas.map((e) => ({
    rotulo: `${FUNNEL_STAGE_LABEL[e.etapa]} (dias ${e.diaInicio} a ${e.diaFim})`,
    valor: [e.objetivo && `Objetivo: ${e.objetivo}`, e.mensagem && `Mensagem: ${e.mensagem}`, e.metrica && `O que medir: ${e.metrica}`].filter(Boolean).join('\n')
  }));
  return {
    resumo: clip([total, task.resumo || titulo].filter(Boolean).join(' · ')),
    conteudo: { campos: [...field('Resumo', task.resumo), ...field('Peças', total), ...stages.filter((f) => f.valor)], revisao: null, justificativa: null },
    editavel: null,
    href: task.funnelId ? `/funil?id=${encodeURIComponent(task.funnelId)}` : '/funil'
  };
}

/** Apresenta o `output` de uma tarefa conforme o tipo. */
export function presentTask(kind: TaskKind, titulo: string, output: unknown): TaskPresentation {
  if (kind === 'post') {
    const draft = readPostDraft(output);
    const review = readDraftReview(output);
    return {
      resumo: summarizePost(draft, review),
      conteudo: { campos: postFields(draft), revisao: review ? reviewView(review) : null, justificativa: null },
      editavel: { tipo: 'post', valores: { titulo: draft.titulo, legenda: draft.legenda } },
      href: draft.data ? `/?data=${draft.data}&pos=${draft.slot}` : draft.tema ? `/?tema=${encodeURIComponent(draft.tema)}` : '/'
    };
  }
  if (kind === 'arte') return presentArt(titulo, output);
  if (kind === 'publicacao') return presentPublication(titulo, output);
  if (kind === 'funil') return presentFunnel(titulo, output);
  if (kind === 'revisao') {
    const review = readReview(output) ?? readDraftReview(output);
    return {
      resumo: review ? clip(`${reviewLine(review)}${review.parecer ? ` · ${review.parecer}` : ''}`) : 'Revisão sem parecer.',
      conteudo: { campos: review ? [] : genericFields(output), revisao: review ? reviewView(review) : null, justificativa: null },
      editavel: null,
      href: null
    };
  }
  const campos = kind === 'pauta' ? pautaFields(output) : genericFields(output);
  return { resumo: campos[0] ? clip(campos[0].valor) : clip(titulo), conteudo: { campos, revisao: null, justificativa: null }, editavel: null, href: null };
}

/** Apresenta uma sugestão do Estrategista. */
export function presentSuggestion(s: SuggestionView): { resumo: string; conteudo: InboxContent; editavel: InboxEditable } {
  const formato = SUGGESTION_FORMAT_LABELS[s.formato];
  return {
    resumo: clip(`${formatDay(s.date)} · ${formato} · ${s.objetivo}`),
    conteudo: {
      campos: [...field('Dia', formatDay(s.date, true)), ...field('Formato', formato), ...field('Objetivo', s.objetivo), ...field('Ocasião', s.ocasiao ?? '')],
      revisao: null,
      justificativa: s.justificativa || null
    },
    editavel: { tipo: 'sugestao', valores: { tema: s.tema, formato: s.formato, objetivo: s.objetivo, date: s.date } }
  };
}

/** Há quanto tempo, em português simples: "agora há pouco", "há 5 min", "há 3 h", "ontem", "há 4 dias" ou o dia e o mês. */
export function whenLabel(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const ms = now.getTime() - then.getTime();
  if (Number.isNaN(ms)) return '';
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'agora há pouco';
  if (min < 60) return `há ${min} min`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'ontem';
  if (days < 8) return `há ${days} dias`;
  return `${String(then.getDate()).padStart(2, '0')}/${String(then.getMonth() + 1).padStart(2, '0')}`;
}
