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

/** O Calendário; com o dia, já abre no mês dele. */
export const calendarHref = (date?: string): string => (date ? `/calendario?data=${date}` : '/calendario');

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
  /** Só no carrossel: os slides, prontos ou não. */
  carrossel?: CarouselView;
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

/** O que a tarefa `arte` de um carrossel guarda em `output.carrossel`. As imagens ficam na tabela `CarouselSlide`. */
export interface CarouselProgress {
  /** A tarefa `arte` dona dos slides (entra no endereço das imagens). */
  id: string;
  /** Um título por slide, da capa à chamada final. */
  titulos: string[];
  /** As ordens (a partir de 1) com a imagem pronta. */
  prontos: number[];
  /** Por que cada slide que falhou não saiu. */
  falhas: Record<string, string>;
}

export interface CarouselSlideView {
  ordem: number;
  titulo: string;
  /** Endereço da imagem; nulo enquanto não está pronta. */
  imagem: string | null;
  nota: string | null;
}

export interface CarouselView {
  total: number;
  prontos: number;
  slides: CarouselSlideView[];
}

export const slideImageHref = (artTaskId: string, ordem: number): string => `/api/agentes/arte/${encodeURIComponent(artTaskId)}/slides/${ordem}`;

export function readCarouselProgress(output: unknown): CarouselProgress | null {
  const r = asRecord(asRecord(output).carrossel);
  const titulos = Array.isArray(r.titulos) ? r.titulos.map(asText) : [];
  if (!titulos.length) return null;
  const prontos = (Array.isArray(r.prontos) ? r.prontos : []).filter((n): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= titulos.length);
  const falhas = Object.fromEntries(Object.entries(asRecord(r.falhas)).map(([k, v]) => [k, asText(v)]));
  return { id: asText(r.id), titulos, prontos, falhas };
}

/** Os slides como a tela os mostra; nulo quando a tarefa não é de um carrossel. */
export function carouselView(output: unknown): CarouselView | null {
  const p = readCarouselProgress(output);
  if (!p?.id) return null;
  const slides = p.titulos.map((titulo, i) => {
    const ordem = i + 1;
    const pronto = p.prontos.includes(ordem);
    return { ordem, titulo, imagem: pronto ? slideImageHref(p.id, ordem) : null, nota: pronto ? null : p.falhas[ordem] || null };
  });
  return { total: slides.length, prontos: slides.filter((s) => s.imagem).length, slides };
}

/** O aviso de custo para gerar `images` slides, a partir da estimativa de uma imagem. */
export function carouselCostText(one: ArtCostEstimate | null, images: number): string {
  if (!one || one.usd === null || one.maxUsd === null) return 'sem estimativa de preço para a IA de imagem configurada';
  return `cerca de ${usd(one.usd * images)} no total, por ${images} ${images === 1 ? 'imagem' : 'imagens'} (até ${usd(one.maxUsd * images)} se precisarem de uma segunda tentativa)`;
}

const usd = (n: number) => `US$ ${n.toFixed(2).replace('.', ',')}`;

/** O texto do aviso de custo. Sem preço conhecido, diz isso em vez de inventar um zero. */
export function costText(perImage: number | null, attempts = 2): ArtCostEstimate {
  if (perImage === null) return { usd: null, maxUsd: null, texto: 'sem estimativa de preço para a IA de imagem configurada' };
  const max = perImage * attempts;
  return { usd: perImage, maxUsd: max, texto: `cerca de ${usd(perImage)} (até ${usd(max)} se precisar de uma segunda tentativa)` };
}
