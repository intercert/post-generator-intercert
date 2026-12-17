// Tipos e leituras da tarefa `arte` (Diretor de arte). Sem nenhum import pesado: a tela (código do navegador), a caixa de
// Aprovações e o núcleo do agente usam o mesmo arquivo. A imagem NUNCA vai no JSON da tarefa: o `Post` guarda o blob e a
// tela pede a imagem pela rota que já existe (`/api/posts/AAAA-MM-DD/image?slot=N`).
import { isValidDate, parseSlot, type Slot } from '@/lib/calendar';
import { asRecord, asText } from '@/lib/agents/order-output';
import type { TaskState } from '@/lib/agents/task-types';

/** `AgentTask.output` de uma tarefa `arte`: onde o post ficou no calendário e quem fez a imagem. */
export interface ArtOutput {
  /** O `Post` salvo no calendário (com a imagem). */
  postId: string;
  date: string;
  slot: Slot;
  formatId: string;
  titulo: string;
  /** Qual IA fez a imagem (ex.: "Gemini (arte completa, 3 referências)"). */
  imageProvider: string;
}

/** `AgentTask.input` de uma tarefa `arte`. */
export interface ArtTaskInput {
  /** A tarefa `post` aprovada da qual a arte sai. */
  postTaskId: string;
}

/** Endereço da imagem do post salvo (rota que já existe). */
export const artImageHref = (date: string, slot: Slot): string => `/api/posts/${date}/image?slot=${slot}`;

/** O post salvo aberto no Criar post (a tela já aceita ?data= e ?pos=). */
export const postHref = (date: string, slot: Slot): string => `/?data=${date}&pos=${slot}`;

/** O Calendário (a tela não aceita o dia na URL: o dono acha o post pela data). */
export const CALENDAR_HREF = '/calendario';

/** Lê o que a tarefa `arte` gravou; nulo se não tem um post salvo com dia e posição válidos. */
export function readArtOutput(value: unknown): ArtOutput | null {
  const r = asRecord(value);
  const date = asText(r.date);
  const slot = parseSlot(r.slot);
  const postId = asText(r.postId);
  if (!postId || !isValidDate(date) || !slot) return null;
  return { postId, date, slot, formatId: asText(r.formatId), titulo: asText(r.titulo), imageProvider: asText(r.imageProvider) };
}

/** Lê a ligação da tarefa `arte` com a tarefa `post`; vazio se não houver. */
export function readArtInput(value: unknown): ArtTaskInput {
  return { postTaskId: asText(asRecord(value).postTaskId) };
}

/** A tarefa `arte` como a API a devolve (sem a imagem, sem segredos). */
export interface ArtTaskView {
  id: string;
  requestId: string | null;
  postTaskId: string;
  titulo: string;
  estado: TaskState;
  nota: string | null;
  /** Preenchido quando a arte já está salva no calendário. */
  arte: (ArtOutput & { imagem: string }) | null;
  createdAt: string;
}

/** Estimativa do que a arte custa, para o dono confirmar antes de gerar. */
export interface ArtCostEstimate {
  /** Dólares por imagem (estimativa); nulo quando não há preço para a IA configurada. */
  usd: number | null;
  /** O máximo se a primeira tentativa não servir e a segunda forma de gerar entrar. */
  maxUsd: number | null;
  /** Texto pronto: "cerca de US$ 0,04 (até US$ 0,08 se precisar de uma segunda tentativa)". */
  texto: string;
}

const usd = (n: number) => `US$ ${n.toFixed(2).replace('.', ',')}`;

/** O texto do aviso de custo. Sem preço conhecido, diz isso em vez de inventar um zero. */
export function costText(perImage: number | null, attempts = 2): ArtCostEstimate {
  if (perImage === null) return { usd: null, maxUsd: null, texto: 'sem estimativa de preço para a IA de imagem configurada' };
  const max = perImage * attempts;
  return { usd: perImage, maxUsd: max, texto: `cerca de ${usd(perImage)} (até ${usd(max)} se precisar de uma segunda tentativa)` };
}
