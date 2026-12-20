// Confere a ficha que veio do navegador (400 em português) e lê a gravada sem confiar nela.
import { ApiError } from '@/lib/api-error';
import { BUSINESS_LIMITS as L, type BusinessProfile } from '@/lib/business/types';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const rows = (v: unknown) => (Array.isArray(v) ? v.filter(isObj) : []);

/** `AAAA-MM-DD` de um dia que existe. */
export function isDay(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

/** Monta a ficha a partir de qualquer valor: campo ruim vira vazio e linha sem conteúdo some. */
export function readBusiness(value: unknown): BusinessProfile {
  const r = isObj(value) ? value : {};
  return {
    produtos: rows(r.produtos)
      .map((p) => ({ nome: str(p.nome), preco: str(p.preco) }))
      .filter((p) => p.nome || p.preco),
    descontos: rows(r.descontos)
      .map((d) => ({ descricao: str(d.descricao), validade: str(d.validade) }))
      .filter((d) => d.descricao || d.validade),
    site: str(r.site),
    canais: str(r.canais),
    publico: str(r.publico),
    diferenciais: str(r.diferenciais),
    duvidas: rows(r.duvidas)
      .map((q) => ({ pergunta: str(q.pergunta), resposta: str(q.resposta) }))
      .filter((q) => q.pergunta || q.resposta),
    nuncaDizer: str(r.nuncaDizer)
  };
}

export function parseBusiness(raw: unknown): BusinessProfile {
  if (!isObj(raw)) throw new ApiError('Envie a ficha do negócio.', 400);
  const ficha = readBusiness(raw);
  const count = (list: unknown[], max: number, label: string) => {
    if (list.length > max) throw new ApiError(`A ficha aceita até ${max} ${label}.`, 400);
  };
  const size = (value: string, max: number, label: string) => {
    if (value.length > max) throw new ApiError(`${label}: o limite é de ${max} caracteres.`, 400);
  };
  count(ficha.produtos, L.produtos, 'produtos ou serviços');
  count(ficha.descontos, L.descontos, 'descontos');
  count(ficha.duvidas, L.duvidas, 'dúvidas');
  for (const p of ficha.produtos) {
    if (!p.nome) throw new ApiError('Informe o nome de cada produto ou serviço que tem preço.', 400);
    size(p.nome, L.nome, 'Produto ou serviço');
    size(p.preco, L.preco, 'Preço');
  }
  for (const d of ficha.descontos) {
    if (!d.descricao) throw new ApiError('Descreva cada desconto que tem validade.', 400);
    size(d.descricao, L.descricao, 'Desconto');
    if (d.validade && !isDay(d.validade)) throw new ApiError('A validade do desconto não é uma data válida.', 400);
  }
  for (const q of ficha.duvidas) {
    if (!q.pergunta) throw new ApiError('Escreva a dúvida de cada resposta.', 400);
    size(q.pergunta, L.pergunta, 'Dúvida');
    size(q.resposta, L.resposta, 'Resposta');
  }
  size(ficha.site, L.site, 'Link do site');
  size(ficha.canais, L.texto, 'Canais de atendimento');
  size(ficha.publico, L.texto, 'Público');
  size(ficha.diferenciais, L.texto, 'Diferenciais');
  size(ficha.nuncaDizer, L.texto, 'O que nunca dizer');
  return ficha;
}
