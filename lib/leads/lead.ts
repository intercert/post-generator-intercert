// Regras puras dos leads (CRM leve): ler e validar o que o dono manda, resumir, dizer se a próxima ação venceu e ordenar o
// quadro. Sem banco, sem Next e sem rede. Erro esperado é `ApiError` 400 com mensagem em português; nada é cortado em
// silêncio (texto grande demais é recusado). Nenhum agente chama isto para mudar um lead: o dono cadastra e move (AD-8).
import { ApiError } from '@/lib/api-error';
import {
  LEAD_LIMITS,
  LEAD_STAGES,
  isLeadOrigin,
  isLeadStage,
  type LeadEdit,
  type LeadInput,
  type LeadOrigin,
  type LeadStage,
  type LeadSummary,
  type LeadView
} from '@/lib/leads/lead-types';

/** Origens que apontam para um funil (e uma peça dele). Nas outras, `funnelId` e `pieceId` não fazem sentido. */
export const LINKED_ORIGINS: readonly LeadOrigin[] = ['funil', 'post'];
export const isLinkedOrigin = (origem: LeadOrigin): boolean => LINKED_ORIGINS.includes(origem);

/** Estágios em que o lead ainda está em jogo (não fechou nem foi perdido). */
export const OPEN_STAGES: readonly LeadStage[] = ['novo', 'conversando', 'proposta'];
export const isOpenStage = (estagio: LeadStage): boolean => OPEN_STAGES.includes(estagio);

const bad = (message: string): never => {
  throw new ApiError(message, 400);
};

const CONTROL_ONE_LINE = /[\u0000-\u001F\u007F]/g;
const CONTROL_MULTILINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Texto de uma linha: sem caracteres de controle, espaços repetidos viram um. */
export function cleanLine(value: string): string {
  return value.replace(CONTROL_ONE_LINE, ' ').replace(/\s+/g, ' ').trim();
}

/** Texto de várias linhas (notas): mantém as quebras, tira controle e os espaços das pontas de cada linha. */
export function cleanNotes(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(CONTROL_MULTILINE, ' ')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

type Field = { label: string; max: number; multiline?: boolean };

/** Lê um campo de texto: `undefined` se não veio ou ficou vazio; erro se não é texto ou passou do limite. */
function readText(raw: Record<string, unknown>, key: string, field: Field): string | undefined {
  const value = raw[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return bad(`${field.label} precisa ser um texto.`);
  const text = field.multiline ? cleanNotes(value) : cleanLine(value);
  if (text.length === 0) return undefined;
  if (text.length > field.max) return bad(`${field.label} passou de ${field.max} caracteres. Encurte o texto.`);
  return text;
}

const FIELDS = {
  nome: { label: 'O nome', max: LEAD_LIMITS.nome },
  contato: { label: 'O contato', max: LEAD_LIMITS.contato },
  notas: { label: 'As notas', max: LEAD_LIMITS.notas, multiline: true },
  proximaAcao: { label: 'A próxima ação', max: LEAD_LIMITS.proximaAcao }
} as const satisfies Record<string, Field>;

/** O dia no formato YYYY-MM-DD, e que existe de verdade no calendário (31/02 não vale). */
export function isValidDate(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

function readDate(raw: Record<string, unknown>): string | undefined {
  const value = raw.proximaData;
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return bad('A data da próxima ação precisa ser um dia no formato AAAA-MM-DD.');
  const text = value.trim();
  if (text === '') return undefined;
  if (!isValidDate(text)) return bad('A data da próxima ação não é um dia válido. Use o formato AAAA-MM-DD.');
  return text;
}

/** O valor em centavos: número inteiro de 0 até o máximo. Texto, decimal e negativo são recusados. */
function readValue(raw: Record<string, unknown>): number | undefined {
  const value = raw.valorCentavos;
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'number' || !Number.isInteger(value)) return bad('O valor precisa ser um número inteiro de centavos.');
  if (value < 0) return bad('O valor não pode ser negativo.');
  if (value > LEAD_LIMITS.valorMaxCentavos) return bad(`O valor passou do máximo de R$ ${(LEAD_LIMITS.valorMaxCentavos / 100).toLocaleString('pt-BR')}.`);
  return value;
}

function readId(raw: Record<string, unknown>, key: 'funnelId' | 'pieceId', label: string): string | undefined {
  const value = raw[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return bad(`${label} é inválido.`);
  const id = value.trim();
  if (id === '') return undefined;
  if (id.length > 64 || !/^[\w-]+$/.test(id)) return bad(`${label} é inválido.`);
  return id;
}

function readOrigin(raw: Record<string, unknown>): LeadOrigin | undefined {
  const value = raw.origem;
  if (value === undefined || value === null || value === '') return undefined;
  if (!isLeadOrigin(value)) return bad('A origem não é uma das opções da lista.');
  return value;
}

function asObject(raw: unknown): Record<string, unknown> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return bad('Envie os dados do lead como um objeto JSON.');
  return raw as Record<string, unknown>;
}

/** Quem veio de um funil ou de um post pode apontar para um funil e uma peça; uma peça sempre vem com o funil dela. */
function checkLinks(origem: LeadOrigin, funnelId: string | null | undefined, pieceId: string | null | undefined): void {
  if (!isLinkedOrigin(origem) && (funnelId || pieceId)) return bad('Só quem veio de um funil ou de um post pode apontar para um funil e uma peça.');
  if (pieceId && !funnelId) return bad('Escolha o funil da peça.');
}

/** Lê o cadastro de um lead novo. Só o nome é obrigatório; a origem padrão é "manual". Campo vazio é o mesmo que não mandar. */
export function parseLeadInput(raw: unknown): LeadInput {
  const body = asObject(raw);
  const nome = readText(body, 'nome', FIELDS.nome);
  if (!nome) return bad('Escreva o nome do lead.');
  const origem = readOrigin(body) ?? 'manual';
  const funnelId = readId(body, 'funnelId', 'O funil');
  const pieceId = readId(body, 'pieceId', 'A peça');
  checkLinks(origem, funnelId, pieceId);

  const lead: LeadInput = { nome, origem };
  const contato = readText(body, 'contato', FIELDS.contato);
  const notas = readText(body, 'notas', FIELDS.notas);
  const proximaAcao = readText(body, 'proximaAcao', FIELDS.proximaAcao);
  const proximaData = readDate(body);
  const valorCentavos = readValue(body);
  if (contato) lead.contato = contato;
  if (funnelId) lead.funnelId = funnelId;
  if (pieceId) lead.pieceId = pieceId;
  if (valorCentavos !== undefined) lead.valorCentavos = valorCentavos;
  if (notas) lead.notas = notas;
  if (proximaAcao) lead.proximaAcao = proximaAcao;
  if (proximaData) lead.proximaData = proximaData;
  const linkCodigo = readText(body, 'linkCodigo', { label: 'O código do link', max: 16 });
  if (linkCodigo) lead.linkCodigo = linkCodigo.toLowerCase();
  return lead;
}

/** Campos de texto opcionais da edição: texto novo, ou `null` para limpar (campo vazio ou nulo limpa). */
const NULLABLE_TEXT = ['contato', 'notas', 'proximaAcao'] as const;

/**
 * Lê a edição do dono: só o que vier muda; `null` (ou texto vazio) limpa um campo opcional. O nome não pode ficar vazio.
 * Edição sem nenhum campo conhecido é erro (não há o que gravar).
 */
export function parseLeadEdit(raw: unknown): LeadEdit {
  const body = asObject(raw);
  const edit: LeadEdit = {};
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined;

  if (has('nome')) {
    const nome = readText(body, 'nome', FIELDS.nome);
    if (!nome) return bad('O nome do lead não pode ficar vazio.');
    edit.nome = nome;
  }
  for (const key of NULLABLE_TEXT) {
    if (has(key)) edit[key] = readText(body, key, FIELDS[key]) ?? null;
  }
  if (has('origem')) {
    const origem = readOrigin(body);
    if (!origem) return bad('A origem não é uma das opções da lista.');
    edit.origem = origem;
  }
  for (const [key, label] of [['funnelId', 'O funil'], ['pieceId', 'A peça']] as const) {
    if (has(key)) edit[key] = readId(body, key, label) ?? null;
  }
  if (has('estagio')) {
    if (!isLeadStage(body.estagio)) return bad('O estágio não é um dos estágios do quadro.');
    edit.estagio = body.estagio;
  }
  if (has('valorCentavos')) edit.valorCentavos = readValue(body) ?? null;
  if (has('proximaData')) edit.proximaData = readDate(body) ?? null;

  if (Object.keys(edit).length === 0) return bad('Não há nada para alterar. Mande ao menos um campo do lead.');
  // Quem sai de "funil"/"post" sem dizer o funil não pode mandar um funil novo junto
  if (edit.origem && !isLinkedOrigin(edit.origem)) checkLinks(edit.origem, edit.funnelId, edit.pieceId);
  else if (edit.pieceId && edit.funnelId === null) bad('Escolha o funil da peça.');
  return edit;
}

/**
 * Junta a edição com o lead que já existe e aplica a regra do vínculo: se a origem final não é funil nem post, o vínculo
 * é limpo; uma peça sempre vem com o funil dela (trocar de funil limpa a peça antiga). Devolve a edição final ou erro 400.
 */
export function reconcileLinks(current: Pick<LeadView, 'origem' | 'funnelId' | 'pieceId'>, edit: LeadEdit): LeadEdit {
  const origem = edit.origem ?? current.origem;
  const out: LeadEdit = { ...edit };
  if (!isLinkedOrigin(origem)) {
    if (edit.funnelId || edit.pieceId) return bad('Só quem veio de um funil ou de um post pode apontar para um funil e uma peça.');
    if (current.funnelId || current.pieceId || edit.funnelId !== undefined || edit.pieceId !== undefined) {
      out.funnelId = null;
      out.pieceId = null;
    }
    return out;
  }
  const funnelId = edit.funnelId !== undefined ? edit.funnelId : current.funnelId;
  if (edit.funnelId !== undefined && edit.funnelId !== current.funnelId && edit.pieceId === undefined) out.pieceId = null;
  const pieceId = out.pieceId !== undefined ? out.pieceId : current.pieceId;
  if (pieceId && !funnelId) return bad('Escolha o funil da peça.');
  return out;
}

/** Cinco estágios com zero, para somar por cima. */
const emptyByStage = (): Record<LeadStage, number> => Object.fromEntries(LEAD_STAGES.map((s) => [s, 0])) as Record<LeadStage, number>;

/**
 * O resumo do topo do quadro. A taxa de fechamento é fechou ÷ (fechou + não fechou) em % inteiro e fica nula enquanto
 * ninguém foi decidido; as somas ficam nulas quando nenhum lead do grupo tem valor. "Sem dado" nunca vira zero.
 */
export function summarizeLeads(leads: readonly Pick<LeadView, 'estagio' | 'valorCentavos'>[]): LeadSummary {
  const porEstagio = emptyByStage();
  let negociacao: number | null = null;
  let fechado: number | null = null;
  for (const lead of leads) {
    porEstagio[lead.estagio] += 1;
    if (lead.valorCentavos === null) continue;
    if (lead.estagio === 'ganho') fechado = (fechado ?? 0) + lead.valorCentavos;
    else if (isOpenStage(lead.estagio)) negociacao = (negociacao ?? 0) + lead.valorCentavos;
  }
  const decididos = porEstagio.ganho + porEstagio.perdido;
  return {
    total: leads.length,
    porEstagio,
    taxaDeFechamento: decididos === 0 ? null : Math.round((porEstagio.ganho / decididos) * 100),
    emNegociacaoCentavos: negociacao,
    fechadoCentavos: fechado
  };
}

export type NextActionState = 'vencida' | 'hoje' | 'proxima';

/**
 * Como está a próxima ação do lead em relação a `hoje` (YYYY-MM-DD): vencida, hoje ou próxima. Nulo quando não há data
 * ou quando o lead já foi decidido (fechou ou não fechou): não há mais o que cobrar.
 */
export function nextActionState(lead: Pick<LeadView, 'estagio' | 'proximaData'>, hoje: string): NextActionState | null {
  if (!lead.proximaData || !isOpenStage(lead.estagio)) return null;
  if (lead.proximaData < hoje) return 'vencida';
  return lead.proximaData === hoje ? 'hoje' : 'proxima';
}

/** O dia de hoje (YYYY-MM-DD) no relógio do aparelho de quem olha; `Date` só para os testes poderem fixar o dia. */
export function todayKey(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const URGENCY: Record<NextActionState, number> = { vencida: 0, hoje: 1, proxima: 2 };

/**
 * A ordem dos cartões numa coluna do quadro: quem tem ação vencida primeiro, depois hoje, depois as próximas (da data mais
 * perto para a mais longe), por fim quem não tem ação marcada, do mexido há menos tempo para o mais antigo.
 */
export function sortForBoard<T extends Pick<LeadView, 'id' | 'estagio' | 'proximaData' | 'updatedAt'>>(leads: readonly T[], hoje: string): T[] {
  const rank = (l: T) => {
    const state = nextActionState(l, hoje);
    return state === null ? 3 : URGENCY[state];
  };
  return [...leads].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra < 3 && a.proximaData !== b.proximaData) return (a.proximaData ?? '') < (b.proximaData ?? '') ? -1 : 1;
    if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
    return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
  });
}

/** Separa os leads por estágio, cada coluna já na ordem do quadro. */
export function groupByStage<T extends Pick<LeadView, 'id' | 'estagio' | 'proximaData' | 'updatedAt'>>(leads: readonly T[], hoje: string): Record<LeadStage, T[]> {
  const out = Object.fromEntries(LEAD_STAGES.map((s) => [s, [] as T[]])) as Record<LeadStage, T[]>;
  for (const lead of sortForBoard(leads, hoje)) out[lead.estagio].push(lead);
  return out;
}
