// Chamadas da tela Pedidos à rota /api/agentes/arte. Gerar a arte demora: a rota responde 200 na hora e manda espaços até
// terminar, então o erro vem no corpo ({ error }). A imagem nunca vem no JSON: a tela usa o endereço da rota de imagem.
import { apiJson, jsonRequest, readKeepAliveJson } from '@/lib/api-client';
import type { ArtCostEstimate, ArtTaskView } from '@/lib/agents/art-types';

export interface ArtInfo {
  arte: ArtTaskView | null;
  estimativa: ArtCostEstimate;
  imagemConfigurada: boolean;
}

const NETWORK_ERROR = 'Não foi possível falar com o servidor. Verifique a conexão e tente de novo.';
const TOO_SLOW = 'O servidor demorou demais para responder. A arte pode ter continuado: confira o estado em instantes.';

export const getArt = (taskId: string) => apiJson<ArtInfo>(`/api/agentes/arte?taskId=${encodeURIComponent(taskId)}`, { cache: 'no-store' });

/** Pede a arte de um post aprovado. Devolve a tarefa `arte`; se falhou, `estado` é `falhou` e `nota` diz por quê. */
export async function requestArt(taskId: string, slide?: number): Promise<ArtTaskView> {
  let res: Response;
  try {
    res = await fetch('/api/agentes/arte', jsonRequest('POST', { taskId, ...(slide ? { slide } : {}) }));
  } catch {
    throw new Error(NETWORK_ERROR);
  }
  // O proxy cortou a conexão antes do corpo (502 a 504): o trabalho pode ter continuado no servidor
  if (!res.ok) throw new Error(TOO_SLOW);
  try {
    return (await readKeepAliveJson<{ arte: ArtTaskView }>(res, 'O servidor respondeu algo que não deu para ler.')).arte;
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error(TOO_SLOW);
    throw error;
  }
}
