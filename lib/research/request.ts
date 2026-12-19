// O pedido da pesquisa, validado. Só a pergunta é obrigatória. Erros: ApiError 400 em português. A tela também usa.
import { ApiError } from '@/lib/api-error';
import { RESEARCH_LIMITS, type ResearchRequest } from '@/lib/research/types';
import { oneLine } from '@/lib/strategy/text';

export function parseResearchRequest(raw: unknown): ResearchRequest {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new ApiError('Envie o pedido da pesquisa.', 400);
  const r = raw as Record<string, unknown>;
  const read = (key: 'pergunta' | 'concorrentes' | 'regiao' | 'palavrasChave', label: string) => {
    const value = r[key];
    const v = typeof value === 'string' ? oneLine(value) : '';
    if (v.length > RESEARCH_LIMITS[key]) throw new ApiError(`${label} pode ter até ${RESEARCH_LIMITS[key]} caracteres.`, 400);
    return v;
  };
  const pergunta = read('pergunta', 'A pergunta');
  if (!pergunta) throw new ApiError('Diga o que você quer pesquisar.', 400);
  const request: ResearchRequest = { pergunta };
  const concorrentes = read('concorrentes', 'O campo de concorrentes');
  const regiao = read('regiao', 'A região');
  if (concorrentes) request.concorrentes = concorrentes;
  if (regiao) request.regiao = regiao;
  const palavrasChave = read('palavrasChave', 'O campo de palavras-chave');
  if (palavrasChave) request.palavrasChave = palavrasChave;
  return request;
}
