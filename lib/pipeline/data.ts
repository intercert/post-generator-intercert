// O que o pipeline guarda na coluna `dados` e como isso vira a tela. Sem Prisma, Next nem rede.
import {
  PIPELINE_STEPS,
  type PipelineAnalysis,
  type PipelineCaptureStep,
  type PipelineMetrics,
  type PipelinePostStep,
  type PipelineResultStep,
  type PipelineServiceStep,
  type PipelineStepId,
  type PipelineView
} from '@/lib/pipeline/types';

export interface PipelineData {
  prompt: string;
  postagem: PipelinePostStep;
  captura: PipelineCaptureStep;
  atendimento: PipelineServiceStep;
  resultado: PipelineResultStep;
  aprovados: PipelineStepId[];
  analise: PipelineAnalysis | null;
}

/** Um pipeline como o repositório o entrega. `imagem` é nula na lista. */
export interface PipelineRecord {
  id: string;
  estrategiaId: string | null;
  titulo: string;
  imagem: string | null;
  publicacaoId: string | null;
  data: PipelineData;
  createdAt: Date;
  updatedAt: Date;
}

export const POST_FIELDS = ['legenda', 'cta', 'verba', 'publico', 'quando'] as const;
export type PostField = (typeof POST_FIELDS)[number];

export const PIPELINE_LIMITS = {
  titulo: 200,
  prompt: 4000,
  /** O limite de legenda do Instagram. */
  legenda: 2200,
  texto: 1500,
  campos: 12,
  campo: 200,
  itens: 30,
  /** Caracteres do data URL (cerca de 6 MB de imagem); fica abaixo dos 10 MB que o proxy do Next aceita no corpo. */
  imagem: 8_000_000
} as const;

export const postFieldLimit = (field: PostField) => (field === 'legenda' ? PIPELINE_LIMITS.legenda : PIPELINE_LIMITS.texto);

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const obj = (v: unknown): Record<string, unknown> => (isObj(v) ? v : {});
const objects = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : []);

/** Lê o JSON gravado sem confiar nele: campo ruim vira vazio. */
export function readData(value: unknown): PipelineData {
  const r = obj(value);
  const post = obj(r.postagem);
  const capture = obj(r.captura);
  const service = obj(r.atendimento);
  const result = obj(r.resultado);
  return {
    prompt: str(r.prompt),
    postagem: { legenda: str(post.legenda), cta: str(post.cta), verba: str(post.verba), publico: str(post.publico), quando: str(post.quando) },
    captura: { onde: str(capture.onde), campos: Array.isArray(capture.campos) ? capture.campos.filter((x): x is string => typeof x === 'string') : [] },
    atendimento: {
      mensagens: objects(service.mensagens).map((m) => ({ titulo: str(m.titulo), texto: str(m.texto) })),
      objecoes: objects(service.objecoes).map((o) => ({ objecao: str(o.objecao), resposta: str(o.resposta) }))
    },
    resultado: { gasto: num(result.gasto), contatos: num(result.contatos), vendas: num(result.vendas) },
    aprovados: PIPELINE_STEPS.filter((s) => Array.isArray(r.aprovados) && r.aprovados.includes(s)),
    analise: isObj(r.analise) ? (r.analise as unknown as PipelineAnalysis) : null
  };
}

/** O que vai para a tela. A imagem só acompanha quando `withImage` (GET por id e PATCH). */
export function viewOf(record: PipelineRecord, metricas: PipelineMetrics | null, withImage = false): PipelineView {
  const { data } = record;
  return {
    id: record.id,
    estrategiaId: record.estrategiaId,
    titulo: record.titulo,
    imagem: { prompt: data.prompt, imagem: withImage ? record.imagem : null },
    postagem: data.postagem,
    captura: data.captura,
    atendimento: data.atendimento,
    resultado: data.resultado,
    aprovados: data.aprovados,
    publicacaoId: record.publicacaoId,
    metricas,
    analise: data.analise,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}
