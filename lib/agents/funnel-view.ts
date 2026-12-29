// O que a tela do funil mostra e permite, em funções puras (sem React, sem rede, sem banco), para a tela e os testes dizerem as
// mesmas palavras. Dado nulo ou ausente vira "Sem dado", nunca zero nem texto inventado.
//
// Regras que a tela segue (AD-8: o funil só planeja; nada vai para o ar sem o dono):
// - `rascunho`: o dono ainda não aprovou na caixa de Aprovações. Pode editar as peças; não envia nem manda escrever texto.
// - `aprovado`: pode enviar as peças do Instagram à agência (cada uma vira um Pedido) e mandar escrever o texto das peças de
//   apoio. Peça já enviada não se edita (o pedido já levou o tema e a chamada).
// - `arquivado`: somente leitura.
import {
  FUNNEL_DAYS,
  FUNNEL_LIMITS,
  FUNNEL_STAGES,
  FUNNEL_STAGE_HINT,
  FUNNEL_STAGE_LABEL,
  FUNNEL_STATE_LABEL,
  MAX_SEND_PIECES,
  isInstagramPiece,
  isSupportPiece,
  type FunnelBrief,
  type FunnelGoal,
  type FunnelListItem,
  type FunnelPace,
  type FunnelPieceEdit,
  type FunnelPieceView,
  type FunnelStage,
  type FunnelStageInfo,
  type FunnelState,
  type FunnelView
} from './funnel-types';

export const NO_DATA = 'Sem dado';

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** O texto aparado, ou "Sem dado" quando vier vazio, nulo ou de outro tipo. */
export function textOrNoData(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.trim() : NO_DATA;
}

/** "1 peça" / "3 peças". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

// ---------- dias ----------

/** "Dia 12" para o texto da peça; sem número, "Sem dado". */
export function dayLabel(dia: number | null | undefined): string {
  return isNum(dia) && dia >= 1 ? `Dia ${Math.floor(dia)}` : NO_DATA;
}

/** A faixa de dias de uma etapa: "Dias 1 a 10", ou "Dia 5" quando for um só. Faixa torta ou ausente, "Sem dado". */
export function dayRangeLabel(inicio: number | null | undefined, fim: number | null | undefined): string {
  if (!isNum(inicio) || !isNum(fim) || inicio < 1 || fim < inicio) return NO_DATA;
  const a = Math.floor(inicio);
  const b = Math.floor(fim);
  return a === b ? `Dia ${a}` : `Dias ${a} a ${b}`;
}

/** A peça cai dentro da faixa de dias da etapa? Sem a faixa, não há o que comparar (devolve null). */
export function pieceInStageRange(piece: Pick<FunnelPieceView, 'dia'>, info: Pick<FunnelStageInfo, 'diaInicio' | 'diaFim'> | null): boolean | null {
  if (!info || !isNum(info.diaInicio) || !isNum(info.diaFim) || !isNum(piece.dia)) return null;
  return piece.dia >= info.diaInicio && piece.dia <= info.diaFim;
}

// ---------- contagens ----------

export interface PieceCounts {
  total: number;
  /** Peças que viram post (feed, carrossel, reel e story). */
  instagram: number;
  /** Peças de apoio (isca, mensagem e página). */
  apoio: number;
  /** Peças do Instagram que já viraram pedido. */
  enviadas: number;
  /** Peças do Instagram que ainda não foram enviadas. */
  naoEnviadas: number;
  /** Peças de apoio que já têm texto. */
  comTexto: number;
}

export function countPieces(pecas: readonly FunnelPieceView[] | null | undefined): PieceCounts {
  const counts: PieceCounts = { total: 0, instagram: 0, apoio: 0, enviadas: 0, naoEnviadas: 0, comTexto: 0 };
  for (const p of pecas ?? []) {
    counts.total += 1;
    if (isInstagramPiece(p.tipo)) {
      counts.instagram += 1;
      if (p.requestId) counts.enviadas += 1;
      else counts.naoEnviadas += 1;
    } else if (isSupportPiece(p.tipo)) {
      counts.apoio += 1;
      if (p.texto && p.texto.trim()) counts.comTexto += 1;
    }
  }
  return counts;
}

/** "6 peças · 4 no Instagram · 2 de apoio · 1 enviada". Funil sem peças: "Nenhuma peça". */
export function countsLine(counts: PieceCounts): string {
  if (counts.total === 0) return 'Nenhuma peça';
  const parts = [plural(counts.total, 'peça', 'peças')];
  if (counts.instagram > 0) parts.push(`${counts.instagram} no Instagram`);
  if (counts.apoio > 0) parts.push(`${counts.apoio} de apoio`);
  if (counts.enviadas > 0) parts.push(`${counts.enviadas} ${counts.enviadas === 1 ? 'enviada' : 'enviadas'}`);
  return parts.join(' · ');
}

/** A linha de um funil na lista: "6 peças · 2 enviadas". Números ausentes viram "Sem dado". */
export function listLine(item: Pick<FunnelListItem, 'totalPecas' | 'enviadas'>): string {
  if (!isNum(item.totalPecas)) return NO_DATA;
  const total = plural(item.totalPecas, 'peça', 'peças');
  if (!isNum(item.enviadas)) return total;
  return `${total} · ${item.enviadas} ${item.enviadas === 1 ? 'enviada' : 'enviadas'}`;
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' });

/** "17/12/2026" no fuso de São Paulo; data ausente ou inválida, "Sem dado". */
export function formatCreated(iso: string | null | undefined): string {
  if (!iso) return NO_DATA;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? NO_DATA : dateFormat.format(date);
}

// ---------- etapas ----------

export interface StageGroup {
  etapa: FunnelStage;
  label: string;
  hint: string;
  /** A etapa como veio do servidor; nulo se faltar na resposta. */
  info: FunnelStageInfo | null;
  objetivo: string;
  mensagem: string;
  metrica: string;
  faixa: string;
  /** Por dia e, no mesmo dia, pela ordem em que o Arquiteto as criou. */
  pecas: FunnelPieceView[];
  counts: PieceCounts;
}

/** As quatro etapas, sempre na ordem da jornada, cada uma com as suas peças. Etapa que faltar na resposta aparece com "Sem dado". */
export function groupByStage(funnel: Pick<FunnelView, 'etapas' | 'pecas'>): StageGroup[] {
  return FUNNEL_STAGES.map((etapa) => {
    const info = (funnel.etapas ?? []).find((e) => e.etapa === etapa) ?? null;
    const pecas = (funnel.pecas ?? [])
      .filter((p) => p.etapa === etapa)
      .sort((a, b) => (isNum(a.dia) ? a.dia : Infinity) - (isNum(b.dia) ? b.dia : Infinity) || a.ordem - b.ordem);
    return {
      etapa,
      label: FUNNEL_STAGE_LABEL[etapa],
      hint: FUNNEL_STAGE_HINT[etapa],
      info,
      objetivo: textOrNoData(info?.objetivo),
      mensagem: textOrNoData(info?.mensagem),
      metrica: textOrNoData(info?.metrica),
      faixa: dayRangeLabel(info?.diaInicio, info?.diaFim),
      pecas,
      counts: countPieces(pecas)
    };
  });
}

// ---------- o que cada ação permite ----------

export interface PieceActions {
  /** A peça é de apoio (só texto) e não do Instagram. */
  apoio: boolean;
  /** Já virou pedido na agência. */
  enviada: boolean;
  temTexto: boolean;
  editar: boolean;
  /** "Escrever texto": só peça de apoio, com o funil aprovado. */
  escrever: boolean;
  /** Pode entrar no envio à agência: peça do Instagram ainda não enviada, com o funil aprovado. */
  enviar: boolean;
  /** Por que alguma ação está fechada, em português; nulo quando nada impede. */
  motivo: string | null;
}

const MOTIVO_RASCUNHO = 'Aprove o funil na caixa de Aprovações para liberar o envio e o texto.';
const MOTIVO_ARQUIVADO = 'Funil arquivado: só leitura.';

export function pieceActions(estado: FunnelState | null | undefined, piece: Pick<FunnelPieceView, 'tipo' | 'requestId' | 'texto'>): PieceActions {
  const apoio = isSupportPiece(piece.tipo);
  const enviada = Boolean(piece.requestId);
  const temTexto = Boolean(piece.texto && piece.texto.trim());
  const base = { apoio, enviada, temTexto };
  if (estado === 'arquivado') return { ...base, editar: false, escrever: false, enviar: false, motivo: MOTIVO_ARQUIVADO };
  if (estado === 'rascunho') return { ...base, editar: true, escrever: false, enviar: false, motivo: MOTIVO_RASCUNHO };
  if (estado === 'aprovado') {
    return {
      ...base,
      editar: !enviada,
      escrever: apoio,
      enviar: isInstagramPiece(piece.tipo) && !enviada,
      motivo: enviada ? 'Já enviada à agência: o pedido já levou o tema e a chamada.' : null
    };
  }
  // Estado ausente ou desconhecido: nada de ação às cegas
  return { ...base, editar: false, escrever: false, enviar: false, motivo: NO_DATA };
}

export interface FunnelActions {
  editar: boolean;
  arquivar: boolean;
  somenteLeitura: boolean;
}

export function funnelActions(estado: FunnelState | null | undefined): FunnelActions {
  if (estado === 'rascunho' || estado === 'aprovado') return { editar: true, arquivar: true, somenteLeitura: false };
  return { editar: false, arquivar: false, somenteLeitura: true };
}

export interface SendBatch {
  /** As peças deste envio (no máximo `MAX_SEND_PIECES`), na ordem do funil. */
  ids: string[];
  /** Quantas peças do Instagram esperam envio (ou, com `limitado`, quantas ficam para o próximo envio). */
  total: number;
  /** Havia mais peças que o limite de um envio: as demais ficam para depois. */
  limitado: boolean;
  podeEnviar: boolean;
  /** Texto do botão. */
  rotulo: string;
  /** Por que o envio está fechado; nulo quando pode enviar. */
  motivo: string | null;
}

/** O que acontece com as peças que passaram do limite de um envio, concordando em número. */
export function leftoverNote(restantes: number): string {
  return restantes === 1 ? 'a outra fica para o próximo' : `as outras ${restantes} ficam para o próximo`;
}

/** O envio à agência de todas as peças que faltam (ou só as de uma etapa). */
export function sendBatch(funnel: Pick<FunnelView, 'estado' | 'pecas'>, etapa?: FunnelStage): SendBatch {
  const doEscopo = (funnel.pecas ?? []).filter((p) => isInstagramPiece(p.tipo) && (etapa ? p.etapa === etapa : true));
  const faltam = doEscopo.filter((p) => !p.requestId).sort((a, b) => a.ordem - b.ordem);
  const ids = faltam.slice(0, MAX_SEND_PIECES).map((p) => p.id);
  const alvo = etapa ? 'desta etapa' : 'do funil';
  const closed = (motivo: string): SendBatch => ({ ids: [], total: faltam.length, limitado: false, podeEnviar: false, rotulo: etapa ? 'Enviar etapa à agência' : 'Enviar peças à agência', motivo });
  if (funnel.estado === 'arquivado') return closed(MOTIVO_ARQUIVADO);
  if (funnel.estado === 'rascunho') return closed(MOTIVO_RASCUNHO);
  if (funnel.estado !== 'aprovado') return closed(NO_DATA);
  if (doEscopo.length === 0) return closed(`Nenhuma peça do Instagram ${alvo}.`);
  if (faltam.length === 0) return closed(`Todas as peças do Instagram ${alvo} já foram enviadas.`);
  const rotulo = etapa ? `Enviar ${plural(ids.length, 'peça', 'peças')} desta etapa` : `Enviar ${plural(ids.length, 'peça', 'peças')} à agência`;
  return { ids, total: faltam.length, limitado: faltam.length > ids.length, podeEnviar: true, rotulo, motivo: null };
}

// ---------- estado do funil e o que falta fazer ----------

export interface FunnelStatus {
  estado: FunnelState | null;
  label: string;
  tone: 'espera' | 'ok' | 'neutro';
}

export function funnelStatus(estado: FunnelState | null | undefined): FunnelStatus {
  if (estado === 'rascunho') return { estado, label: FUNNEL_STATE_LABEL.rascunho, tone: 'espera' };
  if (estado === 'aprovado') return { estado, label: FUNNEL_STATE_LABEL.aprovado, tone: 'ok' };
  if (estado === 'arquivado') return { estado, label: FUNNEL_STATE_LABEL.arquivado, tone: 'neutro' };
  return { estado: null, label: NO_DATA, tone: 'neutro' };
}

export type NextStepKind = 'aprovar' | 'enviar' | 'escrever' | 'acompanhar' | 'vazio' | 'arquivado';

export interface NextStep {
  kind: NextStepKind;
  /** O que falta fazer, em uma frase. */
  message: string;
  /** Para onde o aviso leva, quando leva. */
  href: string | null;
  linkLabel: string | null;
}

/** A mensagem do que falta fazer no funil, na ordem em que o dono deve agir. */
export function nextStep(funnel: Pick<FunnelView, 'estado' | 'pecas'>): NextStep {
  const counts = countPieces(funnel.pecas);
  if (funnel.estado === 'arquivado') return { kind: 'arquivado', message: 'Este funil está arquivado. Você pode consultar, mas não alterar.', href: null, linkLabel: null };
  if (funnel.estado === 'rascunho') {
    return { kind: 'aprovar', message: 'Aprove na caixa de Aprovações. Enquanto isso o funil é só um plano: nada é enviado nem escrito sem a sua decisão.', href: '/aprovacoes', linkLabel: 'Abrir Aprovações' };
  }
  if (counts.total === 0) return { kind: 'vazio', message: 'Este funil não tem peças. Crie um novo funil para recomeçar.', href: null, linkLabel: null };
  if (counts.naoEnviadas > 0) {
    return { kind: 'enviar', message: `Envie as peças à agência: ${plural(counts.naoEnviadas, 'peça do Instagram espera', 'peças do Instagram esperam')} o envio.`, href: null, linkLabel: null };
  }
  const semTexto = counts.apoio - counts.comTexto;
  if (semTexto > 0) {
    return { kind: 'escrever', message: `${plural(semTexto, 'peça de apoio ainda não tem', 'peças de apoio ainda não têm')} texto. Peça o texto em cada uma.`, href: null, linkLabel: null };
  }
  return {
    kind: 'acompanhar',
    message: counts.enviadas > 0 ? 'Tudo enviado. Acompanhe o trabalho da agência em “Pedir à equipe” e decida em Aprovações.' : 'Nada mais a fazer neste funil.',
    href: counts.enviadas > 0 ? '/?modo=pedir' : null,
    linkLabel: counts.enviadas > 0 ? 'Ver os pedidos' : null
  };
}

// ---------- o briefing ----------

/** Os campos do formulário do briefing, como texto (a duração é digitada). */
export interface BriefForm {
  objetivo: string;
  tipo: FunnelGoal;
  oferta: string;
  publico: string;
  duracaoDias: string;
  ritmo: FunnelPace;
  observacoes: string;
}

export const DEFAULT_BRIEF_FORM: BriefForm = {
  objetivo: '',
  tipo: 'leads',
  oferta: '',
  publico: '',
  duracaoDias: String(FUNNEL_DAYS.padrao),
  ritmo: 'normal',
  observacoes: ''
};

export type BriefField = 'objetivo' | 'oferta' | 'publico' | 'duracaoDias' | 'observacoes';
export type BriefErrors = Partial<Record<BriefField, string>>;
export type BriefResult = { ok: true; brief: FunnelBrief } | { ok: false; errors: BriefErrors };

const tooLong = (limit: number) => `Use no máximo ${limit} caracteres.`;

/** Confere o formulário e monta o `FunnelBrief` (opcionais vazios ficam de fora). Mensagens em português. */
export function validateBrief(form: BriefForm): BriefResult {
  const errors: BriefErrors = {};
  const objetivo = form.objetivo.trim();
  const oferta = form.oferta.trim();
  const publico = form.publico.trim();
  const observacoes = form.observacoes.trim();

  if (!objetivo) errors.objetivo = 'Conte o que o funil deve conseguir.';
  else if (objetivo.length > FUNNEL_LIMITS.objetivo) errors.objetivo = tooLong(FUNNEL_LIMITS.objetivo);
  if (!oferta) errors.oferta = 'Diga o que a empresa oferece no fim do funil.';
  else if (oferta.length > FUNNEL_LIMITS.oferta) errors.oferta = tooLong(FUNNEL_LIMITS.oferta);
  if (publico.length > FUNNEL_LIMITS.publico) errors.publico = tooLong(FUNNEL_LIMITS.publico);
  if (observacoes.length > FUNNEL_LIMITS.observacoes) errors.observacoes = tooLong(FUNNEL_LIMITS.observacoes);

  const rawDays = form.duracaoDias.trim();
  const days = /^\d+$/.test(rawDays) ? Number(rawDays) : NaN;
  if (!rawDays) errors.duracaoDias = `Informe a duração em dias, de ${FUNNEL_DAYS.min} a ${FUNNEL_DAYS.max}.`;
  else if (!Number.isInteger(days) || days < FUNNEL_DAYS.min || days > FUNNEL_DAYS.max) errors.duracaoDias = `A duração vai de ${FUNNEL_DAYS.min} a ${FUNNEL_DAYS.max} dias.`;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    brief: {
      objetivo,
      tipo: form.tipo,
      oferta,
      ...(publico ? { publico } : {}),
      duracaoDias: days,
      ritmo: form.ritmo,
      ...(observacoes ? { observacoes } : {})
    }
  };
}

// ---------- editar uma peça ----------

export interface PieceDraft {
  titulo: string;
  tema: string;
  cta: string;
  dia: string;
}

export const draftOf = (piece: Pick<FunnelPieceView, 'titulo' | 'tema' | 'cta' | 'dia'>): PieceDraft => ({
  titulo: piece.titulo ?? '',
  tema: piece.tema ?? '',
  cta: piece.cta ?? '',
  dia: isNum(piece.dia) ? String(piece.dia) : ''
});

export type PieceField = keyof PieceDraft;
export type PieceErrors = Partial<Record<PieceField, string>>;
/** `edit: null` quando nada mudou (não há o que mandar). */
export type PieceEditResult = { ok: true; edit: FunnelPieceEdit | null } | { ok: false; errors: PieceErrors };

/** Confere a edição de uma peça e devolve só os campos que mudaram. `duracaoDias` limita o dia (padrão: o máximo do funil). */
export function validatePieceEdit(piece: Pick<FunnelPieceView, 'id' | 'titulo' | 'tema' | 'cta' | 'dia'>, draft: PieceDraft, duracaoDias?: number | null): PieceEditResult {
  const errors: PieceErrors = {};
  const titulo = draft.titulo.trim();
  const tema = draft.tema.trim();
  const cta = draft.cta.trim();
  const maxDay = isNum(duracaoDias) && duracaoDias >= 1 ? Math.floor(duracaoDias) : FUNNEL_DAYS.max;

  if (!titulo) errors.titulo = 'Dê um título à peça.';
  else if (titulo.length > FUNNEL_LIMITS.titulo) errors.titulo = tooLong(FUNNEL_LIMITS.titulo);
  if (!tema) errors.tema = 'Diga sobre o que é a peça.';
  else if (tema.length > FUNNEL_LIMITS.tema) errors.tema = tooLong(FUNNEL_LIMITS.tema);
  if (!cta) errors.cta = 'Escreva a chamada para ação (o que a pessoa deve fazer).';
  else if (cta.length > FUNNEL_LIMITS.cta) errors.cta = tooLong(FUNNEL_LIMITS.cta);

  const rawDay = draft.dia.trim();
  const dia = /^\d+$/.test(rawDay) ? Number(rawDay) : NaN;
  if (!rawDay) errors.dia = 'Informe o dia da peça.';
  else if (!Number.isInteger(dia) || dia < 1 || dia > maxDay) errors.dia = `O dia vai de 1 a ${maxDay}.`;

  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const edit: FunnelPieceEdit = { id: piece.id };
  if (titulo !== piece.titulo) edit.titulo = titulo;
  if (tema !== piece.tema) edit.tema = tema;
  if (cta !== piece.cta) edit.cta = cta;
  if (dia !== piece.dia) edit.dia = dia;
  return { ok: true, edit: Object.keys(edit).length > 1 ? edit : null };
}
