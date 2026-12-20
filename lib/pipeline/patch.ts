// Confere o PATCH (nada do navegador é gravado sem passar por aqui) e o aplica ao pipeline. Erros: ApiError em português.
import { ApiError } from '@/lib/api-error';
import { PIPELINE_LIMITS, POST_FIELDS, postFieldLimit, type PipelineRecord } from '@/lib/pipeline/data';
import { PIPELINE_STEPS, type PipelinePatch, type PipelineStepId } from '@/lib/pipeline/types';

const IMAGE_PREFIX = /^data:image\/(png|jpeg|webp);base64,/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function fail(message: string, status = 400): never {
  throw new ApiError(message, status);
}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const section = (v: unknown, name: string): Record<string, unknown> => (isObj(v) ? v : fail(`Envie "${name}" como um objeto.`));

function text(v: unknown, name: string, max: number): string {
  if (typeof v !== 'string') return fail(`"${name}" precisa ser um texto.`);
  const t = v.replace(/\r\n?/g, '\n').trim();
  return t.length <= max ? t : fail(`"${name}" pode ter até ${max} caracteres.`);
}

function image(v: unknown): string | null {
  if (v === null) return null;
  if (typeof v !== 'string') return fail('A imagem precisa ser um data URL ou vazia.');
  if (v.length > PIPELINE_LIMITS.imagem) return fail('A imagem é grande demais (máximo de cerca de 6 MB).', 413);
  const prefix = IMAGE_PREFIX.exec(v);
  return prefix && BASE64.test(v.slice(prefix[0].length)) ? v : fail('A imagem precisa ser PNG, JPEG ou WebP em data URL.');
}

function amount(v: unknown, name: string, whole: boolean): number | null {
  if (v === null) return null;
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1e9 || (whole && !Number.isInteger(v))) {
    return fail(`"${name}" precisa ser ${whole ? 'um número inteiro' : 'um número'} de 0 em diante, ou vazio.`);
  }
  return v;
}

export function parsePatch(raw: Record<string, unknown>): PipelinePatch {
  const patch: PipelinePatch = {};

  if (raw.imagem !== undefined) {
    const r = section(raw.imagem, 'imagem');
    patch.imagem = {};
    if (r.prompt !== undefined) patch.imagem.prompt = text(r.prompt, 'prompt', PIPELINE_LIMITS.prompt);
    if (r.imagem !== undefined) patch.imagem.imagem = image(r.imagem);
  }
  if (raw.postagem !== undefined) {
    const r = section(raw.postagem, 'postagem');
    patch.postagem = {};
    for (const key of POST_FIELDS) if (r[key] !== undefined) patch.postagem[key] = text(r[key], key, postFieldLimit(key));
  }
  if (raw.captura !== undefined) {
    const r = section(raw.captura, 'captura');
    patch.captura = {};
    if (r.onde !== undefined) patch.captura.onde = text(r.onde, 'onde', PIPELINE_LIMITS.texto);
    if (r.campos !== undefined) {
      const fields = r.campos;
      if (!Array.isArray(fields) || fields.length > PIPELINE_LIMITS.campos) fail(`A captura aceita até ${PIPELINE_LIMITS.campos} campos.`);
      patch.captura.campos = fields.map((c: unknown) => text(c, 'campos', PIPELINE_LIMITS.campo)).filter(Boolean);
    }
  }
  if (raw.resultado !== undefined) {
    const r = section(raw.resultado, 'resultado');
    patch.resultado = {};
    if (r.gasto !== undefined) patch.resultado.gasto = amount(r.gasto, 'gasto', false);
    if (r.contatos !== undefined) patch.resultado.contatos = amount(r.contatos, 'contatos', true);
    if (r.vendas !== undefined) patch.resultado.vendas = amount(r.vendas, 'vendas', true);
  }
  if (raw.aprovar !== undefined) {
    const r = section(raw.aprovar, 'aprovar');
    if (!(PIPELINE_STEPS as readonly unknown[]).includes(r.passo) || typeof r.aprovado !== 'boolean') fail('Passo ou aprovação inválidos.');
    patch.aprovar = { passo: r.passo as PipelineStepId, aprovado: r.aprovado as boolean };
  }
  if (raw.publicacaoId !== undefined) {
    const v = raw.publicacaoId;
    if (v !== null && (typeof v !== 'string' || !v || v.length > 191)) fail('Publicação inválida.');
    patch.publicacaoId = v as string | null;
  }
  if (raw.aplicarSugestao !== undefined) {
    if (typeof raw.aplicarSugestao !== 'boolean') fail('"aplicarSugestao" precisa ser verdadeiro ou falso.');
    patch.aplicarSugestao = raw.aplicarSugestao as boolean;
  }

  return Object.keys(patch).length > 0 ? patch : fail('Nada para alterar.');
}

/**
 * Devolve o pipeline alterado. Um passo aprovado cujo conteúdo muda perde a aprovação (o dono confere de novo); a
 * aprovação pedida no mesmo PATCH vale por último.
 */
export function applyPatch(record: PipelineRecord, patch: PipelinePatch): PipelineRecord {
  const data = structuredClone(record.data);
  let { imagem, publicacaoId } = record;
  const changed = new Set<PipelineStepId>();

  if (patch.aplicarSugestao !== undefined) {
    const suggestion = data.analise?.sugestao;
    if (!data.analise || !suggestion) fail('Não há sugestão para aplicar ou descartar.', 409);
    if (patch.aplicarSugestao && data.postagem[suggestion.campo] !== suggestion.valor) {
      data.postagem[suggestion.campo] = suggestion.valor;
      changed.add('postagem');
    }
    data.analise.sugestao = null;
  }

  if (patch.imagem) {
    const { prompt, imagem: next } = patch.imagem;
    if (prompt !== undefined && prompt !== data.prompt) {
      data.prompt = prompt;
      changed.add('imagem');
    }
    if (next !== undefined && next !== imagem) {
      imagem = next;
      changed.add('imagem');
    }
  }
  if (patch.postagem) {
    for (const key of POST_FIELDS) {
      const value = patch.postagem[key];
      if (value === undefined || value === data.postagem[key]) continue;
      data.postagem[key] = value;
      changed.add('postagem');
      // A sugestão era para o texto antigo
      if (data.analise?.sugestao?.campo === key) data.analise.sugestao = null;
    }
  }
  if (patch.captura) {
    const next = { ...data.captura, ...patch.captura };
    if (JSON.stringify(next) !== JSON.stringify(data.captura)) changed.add('captura');
    data.captura = next;
  }
  if (patch.resultado) data.resultado = { ...data.resultado, ...patch.resultado };

  // Outra publicação: a análise falava dos números da anterior
  if (patch.publicacaoId !== undefined && patch.publicacaoId !== publicacaoId) {
    publicacaoId = patch.publicacaoId;
    data.analise = null;
  }

  data.aprovados = data.aprovados.filter((s) => !changed.has(s));
  if (patch.aprovar) {
    const { passo, aprovado } = patch.aprovar;
    data.aprovados = PIPELINE_STEPS.filter((s) => (s === passo ? aprovado : data.aprovados.includes(s)));
  }

  return { ...record, imagem, publicacaoId, data };
}
