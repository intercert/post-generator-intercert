// As sugestões dos agentes e a decisão do dono sobre elas (AD-8: o agente sugere, o dono aprova). Aprovar cria só uma
// entrada de rascunho no calendário (status "pendente"); nunca cria Post, publica nem agenda. Sem Next e sem Prisma: o
// repositório entra por parâmetro, então os testes usam um repositório em memória.
import { ApiError } from '@/lib/api-error';
import { ENTRY_LIMITS, MAX_POSTS_PER_DAY, formatDay, freeSlot, isValidDate, normalizeEntry, type CalendarEntry, type Slot } from '@/lib/calendar';
import { PROPOSAL_LIMITS, SUGGESTION_FORMAT_LABELS, normalizeFormat, type SuggestionFormat } from '@/lib/agents/suggestion-format';

export type SuggestionStatus = 'sugerida' | 'aprovada' | 'recusada';

/** Uma sugestão como o banco a guarda. */
export interface SuggestionRow {
  id: string;
  workspaceId: string;
  agent: string;
  date: string;
  slot: number;
  tema: string;
  formato: string;
  objetivo: string;
  ocasiao: string | null;
  justificativa: string;
  status: SuggestionStatus;
  batchId: string;
  calendarEntryId: string | null;
  createdAt: Date;
}

/** O que as rotas devolvem: só estes campos, nunca a linha inteira (e nunca chave de API). */
export interface SuggestionView {
  id: string;
  date: string;
  slot: number;
  tema: string;
  formato: SuggestionFormat;
  objetivo: string;
  ocasiao: string | null;
  justificativa: string;
  status: SuggestionStatus;
  batchId: string;
  calendarEntryId: string | null;
  createdAt: string;
}

export function toView(row: SuggestionRow): SuggestionView {
  return {
    id: row.id,
    date: row.date,
    slot: row.slot,
    tema: row.tema,
    formato: normalizeFormat(row.formato) ?? 'feed',
    objetivo: row.objetivo,
    ocasiao: row.ocasiao,
    justificativa: row.justificativa,
    status: row.status,
    batchId: row.batchId,
    calendarEntryId: row.calendarEntryId,
    createdAt: row.createdAt.toISOString()
  };
}

/** Edição do dono antes de aprovar. */
export interface SuggestionEdit {
  tema: string;
  formato: SuggestionFormat;
  objetivo: string;
  date: string;
}

/** Lê e valida a edição vinda do corpo da requisição; ApiError 400 com a frase pronta se algo faltar. */
export function parseEdit(raw: unknown): SuggestionEdit {
  const r = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : null;
  if (!r) throw new ApiError('Envie a edição em "edicao".', 400);
  const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const tema = clean(r.tema, PROPOSAL_LIMITS.tema);
  const objetivo = clean(r.objetivo, PROPOSAL_LIMITS.objetivo);
  const formato = normalizeFormat(r.formato);
  const date = typeof r.date === 'string' ? r.date.trim() : '';
  if (!tema) throw new ApiError('Escreva o tema do post.', 400);
  if (!objetivo) throw new ApiError('Escreva o objetivo do post.', 400);
  if (!formato) throw new ApiError('Escolha um formato: feed, carrossel, reel ou story.', 400);
  if (!isValidDate(date)) throw new ApiError('Escolha uma data válida.', 400);
  return { tema, formato, objetivo, date };
}

/** A entrada de rascunho do calendário que a sugestão vira: tema como primeira data/assunto, o formato e a justificativa nos detalhes. */
export function entryFromSuggestion(
  s: Pick<SuggestionRow, 'tema' | 'objetivo' | 'ocasiao' | 'justificativa'> & { formato: string },
  date: string,
  slot: Slot
): CalendarEntry {
  const formato = normalizeFormat(s.formato) ?? 'feed';
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const ocasioes = [s.tema, ...(s.ocasiao && !same(s.ocasiao, s.tema) ? [s.ocasiao] : [])];
  const detalhes = `Sugestão do Estrategista. Formato sugerido: ${SUGGESTION_FORMAT_LABELS[formato]}. ${s.justificativa}`.slice(0, ENTRY_LIMITS.detalhes);
  const entry = normalizeEntry({ date, slot, ocasioes, objetivo: s.objetivo, detalhes, status: 'pendente' });
  if (!entry) throw new ApiError('Escolha uma data válida.', 400);
  return entry;
}

export interface SuggestionRepo {
  find(workspaceId: string, id: string): Promise<SuggestionRow | null>;
  /** Posições já ocupadas no calendário na data. */
  takenSlots(workspaceId: string, date: string): Promise<Slot[]>;
  /**
   * Grava, de uma vez só, a entrada do calendário e a sugestão aprovada (com a edição, se houve). Se a posição foi
   * tomada nesse meio-tempo, lança ApiError 409. Devolve o id da entrada criada.
   */
  approve(workspaceId: string, row: SuggestionRow, entry: CalendarEntry, edit: SuggestionEdit | null): Promise<{ entryId: string; row: SuggestionRow }>;
  refuse(workspaceId: string, id: string): Promise<SuggestionRow>;
}

export type Decision = { acao: 'aprovar'; edicao?: SuggestionEdit } | { acao: 'recusar' };

/** Lê o corpo do PATCH: `{ acao: 'aprovar' | 'recusar', edicao? }`. */
export function parseDecision(body: Record<string, unknown>): Decision {
  if (body.acao === 'recusar') return { acao: 'recusar' };
  if (body.acao === 'aprovar') return body.edicao === undefined ? { acao: 'aprovar' } : { acao: 'aprovar', edicao: parseEdit(body.edicao) };
  throw new ApiError('Ação inválida. Use "aprovar" ou "recusar".', 400);
}

/** O dono decide uma sugestão. Aprovar cria só o rascunho no calendário; um dia sem vaga devolve 409 e nada muda. */
export async function decideSuggestion(repo: SuggestionRepo, workspaceId: string, id: string, decision: Decision): Promise<SuggestionView> {
  const row = await repo.find(workspaceId, id);
  if (!row) throw new ApiError('Sugestão não encontrada.', 404);
  if (row.status !== 'sugerida') {
    throw new ApiError(`Esta sugestão já foi ${row.status === 'aprovada' ? 'aprovada' : 'recusada'}.`, 409);
  }

  if (decision.acao === 'recusar') return toView(await repo.refuse(workspaceId, id));

  const edit = decision.edicao ?? null;
  const date = edit?.date ?? row.date;
  const taken = await repo.takenSlots(workspaceId, date);
  const slot = freeSlot(taken);
  if (!slot) throw new ApiError(`${formatDay(date)} já tem ${MAX_POSTS_PER_DAY} posts no calendário. Escolha outro dia em "Editar e aprovar".`, 409);

  const source = edit ? { ...row, tema: edit.tema, formato: edit.formato, objetivo: edit.objetivo } : row;
  const entry = entryFromSuggestion(source, date, slot);
  const saved = await repo.approve(workspaceId, row, entry, edit);
  return toView(saved.row);
}
