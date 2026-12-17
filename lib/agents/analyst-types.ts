// Tipos e leituras do Analista que o navegador também usa (sem imports de servidor: nada de IA, banco ou Next). O
// servidor monta a análise em `analyst.ts`; a tela (cartão da Visão geral e resumo do relatório) só lê o que está aqui.
import { isPeriodId, type PeriodId } from '@/lib/account-view';
import { SUGGESTION_FORMATS, type SuggestionFormat } from '@/lib/agents/suggestion-format';

export const ANALYST_AGENT = 'analista';
export const ANALYSIS_KIND = 'analise';

/** Quantos achados e ações a análise mostra, no máximo. */
export const FINDINGS_MAX = 5;
export const ACTIONS_MAX = 3;
/** Tamanhos máximos dos textos (a IA que passar disso é cortada ou descartada). */
export const ANALYST_LIMITS = { resumo: 700, titulo: 100, evidencia: 320, porque: 420, acaoTitulo: 100, acaoObjetivo: 200 } as const;

/** O período analisado: o mesmo da Visão geral (termina ontem) e o anterior, do mesmo tamanho. */
export interface AnalysisPeriod {
  id: PeriodId;
  dias: number;
  /** YYYY-MM-DD */
  desde: string;
  ate: string;
  anteriorDesde: string;
  anteriorAte: string;
}

export type FactGroup = 'conta' | 'publicacoes' | 'engajamento' | 'alcance' | 'melhores' | 'destaques' | 'frequencia';

/**
 * Um número do período, já rotulado. `semDado` é "a Meta não mandou" e nunca vira zero: `valor` fica nulo. A `frase` é a
 * leitura pronta em português (usada sozinha quando a IA não entra) e é a única coisa que a IA recebe.
 */
export interface Fact {
  id: string;
  grupo: FactGroup;
  rotulo: string;
  valor: number | null;
  anterior: number | null;
  /** Variação contra o período anterior, em %; nulo quando não dá para comparar. */
  variacaoPercent: number | null;
  semDado: boolean;
  /** Texto de apoio (formato, dia, título do post), ou nulo. */
  detalhe: string | null;
  frase: string;
}

export interface Finding {
  titulo: string;
  evidencia: string;
  porque: string;
}

export interface ProposedAction {
  titulo: string;
  /** O objetivo curto que vai para o pedido à agência (o dono confirma lá). */
  objetivo: string;
  formato: SuggestionFormat | null;
}

/** O que cada análise guarda em `AgentTask.output`. Nunca traz chave nem token. */
export interface AnalysisOutput {
  periodo: AnalysisPeriod;
  /** ISO */
  geradaEm: string;
  fatos: Fact[];
  resumo: string;
  achados: Finding[];
  acoes: ProposedAction[];
  /** "Análise parcial": só os números em frases prontas (sem IA, IA inválida ou sem dados suficientes). */
  parcial: boolean;
  motivoParcial: string | null;
  /** Qual IA escreveu a explicação; nulo quando ela não entrou. */
  ia: { provider: string; model: string } | null;
  /** Quantos achados ou ações da IA foram descartados na conferência. */
  descartados: number;
}

/** O que a API devolve de uma análise. */
export interface AnalysisView extends AnalysisOutput {
  id: string;
}

export interface AnalysisResponse {
  analise: AnalysisView | null;
  /** A análise é de uma janela que já passou (o período andou desde então): vale atualizar. */
  desatualizada: boolean;
  /** Nesta resposta a análise foi reaproveitada (feita há menos de 6 horas), sem chamar a IA. */
  reaproveitada?: boolean;
}

// ---------------------------------------------------------------- leitura tolerante do que está no banco

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function readPeriod(v: unknown): AnalysisPeriod | null {
  if (!isRecord(v) || !isPeriodId(v.id)) return null;
  const { desde, ate, anteriorDesde, anteriorAte } = v;
  if (typeof v.dias !== 'number' || [desde, ate, anteriorDesde, anteriorAte].some((d) => typeof d !== 'string')) return null;
  return { id: v.id, dias: v.dias, desde: desde as string, ate: ate as string, anteriorDesde: anteriorDesde as string, anteriorAte: anteriorAte as string };
}

function readFact(v: unknown): Fact | null {
  if (!isRecord(v)) return null;
  const id = str(v.id);
  const rotulo = str(v.rotulo);
  const frase = str(v.frase);
  if (!id || !rotulo || frase === null || typeof v.semDado !== 'boolean') return null;
  return {
    id,
    grupo: (str(v.grupo) ?? 'conta') as FactGroup,
    rotulo,
    valor: numOrNull(v.valor),
    anterior: numOrNull(v.anterior),
    variacaoPercent: numOrNull(v.variacaoPercent),
    semDado: v.semDado,
    detalhe: str(v.detalhe),
    frase
  };
}

function readFinding(v: unknown): Finding | null {
  if (!isRecord(v)) return null;
  const titulo = str(v.titulo);
  const evidencia = str(v.evidencia);
  const porque = str(v.porque);
  return titulo && evidencia && porque !== null ? { titulo, evidencia, porque } : null;
}

function readAction(v: unknown): ProposedAction | null {
  if (!isRecord(v)) return null;
  const titulo = str(v.titulo);
  const objetivo = str(v.objetivo);
  if (!titulo || !objetivo) return null;
  const formato = (SUGGESTION_FORMATS as readonly string[]).includes(String(v.formato)) ? (v.formato as SuggestionFormat) : null;
  return { titulo, objetivo, formato };
}

/** Lê o `output` de uma tarefa do Analista; nulo se não tiver a forma esperada (tarefa velha ou de outro tipo). */
export function readAnalysisOutput(raw: unknown): AnalysisOutput | null {
  if (!isRecord(raw)) return null;
  const periodo = readPeriod(raw.periodo);
  const geradaEm = str(raw.geradaEm);
  const resumo = str(raw.resumo);
  if (!periodo || !geradaEm || Number.isNaN(Date.parse(geradaEm)) || resumo === null || !Array.isArray(raw.fatos) || typeof raw.parcial !== 'boolean') return null;
  const ia = isRecord(raw.ia) && str(raw.ia.provider) && str(raw.ia.model) ? { provider: raw.ia.provider as string, model: raw.ia.model as string } : null;
  return {
    periodo,
    geradaEm,
    fatos: raw.fatos.map(readFact).filter((f): f is Fact => f !== null),
    resumo,
    achados: (Array.isArray(raw.achados) ? raw.achados : []).map(readFinding).filter((f): f is Finding => f !== null),
    acoes: (Array.isArray(raw.acoes) ? raw.acoes : []).map(readAction).filter((a): a is ProposedAction => a !== null),
    parcial: raw.parcial,
    motivoParcial: str(raw.motivoParcial),
    ia,
    descartados: typeof raw.descartados === 'number' ? raw.descartados : 0
  };
}

// ---------------------------------------------------------------- ligação com os Pedidos

/**
 * O endereço de "Pedir à agência": abre Pedidos com o objetivo (e o formato) já preenchidos. NÃO cria pedido: o dono
 * confere e confirma lá (AD-8).
 */
export function askAgencyHref(action: Pick<ProposedAction, 'objetivo' | 'formato'>): string {
  const params = new URLSearchParams({ objetivo: action.objetivo });
  if (action.formato) params.set('formato', action.formato);
  return `/pedidos?${params.toString()}`;
}
