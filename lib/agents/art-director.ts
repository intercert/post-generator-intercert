// O Diretor de arte: quando o dono APROVA o rascunho de texto de um post (tarefa `post` de Pedidos), ele gera a arte pela
// identidade visual da empresa, salva o post com imagem no calendário (como rascunho) e entrega uma tarefa `arte` para o
// dono aprovar. Regras fixas: nenhum agente aprova nem publica (AD-8), e NÃO existe imagem padrão: se nenhuma IA entrega a
// imagem, a tarefa vira `falhou` com uma nota em português e nada é salvo.
//
// Sem Next, sem banco, sem rede: o repositório, o gerador de imagem, o teto de gasto e o relógio entram por parâmetro, então
// os testes não gastam IA. A imagem em si sai da MESMA geração do `/api/generate` (ver `art-generator.ts`).
import { ApiError } from '@/lib/api-error';
import type { Brand } from '@/lib/brand';
import { entryKey, freeSlot, isValidDate, SLOTS, todayISO, type Slot } from '@/lib/calendar';
import { artImageHref, costText, readArtInput, readArtOutput, type ArtCostEstimate, type ArtOutput, type ArtTaskView } from '@/lib/agents/art-types';
import { estimateImageCostUsd } from '@/lib/ai/pricing';
import { FORMAT_ID_OF, STALE_MS, type RequestRow, type TaskRow } from '@/lib/agents/executor';
import { asRecord, asText, plainTitle, readPostDraft } from '@/lib/agents/order-output';
import type { PostDraft } from '@/lib/agents/order-types';
import type { Briefing, TaskState } from '@/lib/agents/task-types';
import { getFormat } from '@/lib/formats';

/** Quantos dias à frente se procura um dia livre no calendário. */
export const SEARCH_DAYS = 120;

export const ART_AGENT = 'diretor-de-arte';

// ---------------------------------------------------------------- escolha do dia

/** "2026-12-17" + 3 dias = "2026-12-20". Conta em UTC para o horário de verão não mexer no dia. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}

export interface SlotChoice {
  date: string;
  slot: Slot;
  /** O prazo do briefing era uma data livre e foi usado. */
  doPrazo: boolean;
  /** O briefing trazia uma data (o prazo), mas ela não serviu: passou ou já estava ocupada. */
  prazoRecusado: string | null;
}

const takenSlotsOf = (date: string, taken: ReadonlySet<string>): Slot[] => SLOTS.filter((s) => taken.has(entryKey(date, s)));

/**
 * Escolhe o dia e a posição da arte. O prazo do briefing vale se for uma data de hoje em diante com posição livre; senão, o
 * primeiro dia livre a partir de amanhã. `taken` são as chaves `AAAA-MM-DD:N` que já têm post ou item no calendário (a
 * unicidade é por empresa, dia e posição). Devolve null se nada está livre dentro de `SEARCH_DAYS` dias.
 */
export function pickArtSlot(input: { prazo?: string; today: string; taken: ReadonlySet<string> }): SlotChoice | null {
  const { prazo, today, taken } = input;
  const wanted = typeof prazo === 'string' && isValidDate(prazo.trim()) ? prazo.trim() : null;
  if (wanted && wanted >= today) {
    const slot = freeSlot(takenSlotsOf(wanted, taken));
    if (slot) return { date: wanted, slot, doPrazo: true, prazoRecusado: null };
  }
  for (let i = 1; i <= SEARCH_DAYS; i++) {
    const date = addDays(today, i);
    const slot = freeSlot(takenSlotsOf(date, taken));
    if (slot) return { date, slot, doPrazo: false, prazoRecusado: wanted };
  }
  return null;
}

// ---------------------------------------------------------------- contratos injetados

/** Nenhuma IA entregou a imagem (ou a arte não pôde ser feita). A mensagem já vem em português e pode ir para o dono. */
export class ArtImageError extends Error {}

/** O que o gerador entrega: a imagem pronta no tamanho do formato e o que serve para reaproveitar em outra IA. */
export interface ArtImage {
  bytes: Uint8Array;
  type: string;
  /** Qual IA fez a imagem. */
  provider: string;
  prompt: string;
  json: Record<string, unknown>;
  postPrompt: string;
  postJson: Record<string, unknown>;
  /** Aviso para o dono (ex.: o texto da arte não pôde ser conferido); vazio quando não há. */
  warning: string;
  /** O que foi guardado como identidade da empresa nesta arte (sem as logos). */
  brandJson: string;
}

export interface ArtRequest {
  draft: PostDraft;
  brand: Brand;
  /** O dia em que o post vai ficar (entra no prompt como data de publicação). */
  date: string;
}

/** Gera a arte. Lança `ArtImageError` quando nenhuma IA entrega a imagem. */
export type ArtGenerator = (request: ArtRequest) => Promise<ArtImage>;

/** O post a salvar no calendário. É o que `PUT /api/posts/[date]` grava, mais o item do calendário. */
export interface PostToSave {
  date: string;
  slot: Slot;
  titulo: string;
  layout: string;
  formatId: string;
  legenda: string;
  usedProvider: string;
  imageProvider: string;
  imageWarning: string;
  imagePrompt: string;
  imageJson: string;
  postPrompt: string;
  postJson: string;
  brandJson: string;
  imageType: string;
  image: Uint8Array;
  /** O item do calendário que acompanha o post (`status: gerado`). */
  entry: { objetivo: string; detalhes: string };
}

export interface ArtRepo {
  findTask(workspaceId: string, id: string): Promise<TaskRow | null>;
  findRequest(workspaceId: string, id: string): Promise<RequestRow | null>;
  /** A tarefa `arte` que já existe para o post, se houver. */
  findArtTask(workspaceId: string, postTaskId: string): Promise<TaskRow | null>;
  loadBrand(workspaceId: string): Promise<Brand | null>;
  /** Chaves `AAAA-MM-DD:N` ocupadas (por um `Post` ou por um item do calendário) de `from` a `to`. */
  takenKeys(workspaceId: string, from: string, to: string): Promise<string[]>;
  /**
   * Põe a tarefa `arte` em andamento: cria uma nova ou retoma `existing` (que falhou, está na fila ou parou há muito tempo).
   * Devolve o id, ou null se outra execução chegou antes.
   */
  claimArt(workspaceId: string, args: { postTaskId: string; requestId: string | null; titulo: string; existing: TaskRow | null; staleBefore: Date }): Promise<string | null>;
  /** Grava o `Post` e o item do calendário de uma vez. Lança `ApiError` 409 se o dia e a posição foram ocupados nesse meio-tempo. */
  savePost(workspaceId: string, post: PostToSave): Promise<{ postId: string }>;
  finishArt(workspaceId: string, id: string, patch: { estado: TaskState; output?: unknown; nota?: string | null }): Promise<void>;
}

export interface ArtDeps {
  repo: ArtRepo;
  workspaceId: string;
  generate: ArtGenerator;
  /** Confere o teto diário de gasto; lança `ApiError` 429 se passou. */
  assertBudget: (workspaceId: string) => Promise<void>;
  now?: () => Date;
}

// ---------------------------------------------------------------- custo

/**
 * Estimativa do custo da arte para o aviso de confirmação: uma imagem pelo preço mais alto entre as IAs de imagem
 * configuradas (a arte com referências usa o Gemini; a foto de fundo tenta o OpenAI primeiro). Até duas imagens se a
 * primeira forma de gerar não servir. É estimativa (`lib/ai/pricing.ts`), não a fatura.
 */
export function estimateArtCost(configured: { openai: boolean; gemini: boolean }): ArtCostEstimate {
  const prices = [configured.gemini ? estimateImageCostUsd('gemini', 'gemini-nano-banana-2.1') : null, configured.openai ? estimateImageCostUsd('openai', 'dall-e-3') : null].filter((p): p is number => p !== null);
  return costText(prices.length ? Math.max(...prices) : null);
}

// ---------------------------------------------------------------- leitura

/** A tarefa `arte` como a API a devolve: sem a imagem, só o endereço dela. */
export function toArtView(row: TaskRow): ArtTaskView {
  const out = readArtOutput(row.output);
  return {
    id: row.id,
    requestId: row.requestId,
    postTaskId: readArtInput(row.input).postTaskId,
    titulo: row.titulo,
    estado: row.estado,
    nota: row.nota,
    arte: out ? { ...out, imagem: artImageHref(out.date, out.slot) } : null,
    createdAt: row.createdAt.toISOString()
  };
}

/** A arte de um post, ou null se ainda não há. */
export async function getArt(repo: ArtRepo, workspaceId: string, postTaskId: string): Promise<ArtTaskView | null> {
  const post = await repo.findTask(workspaceId, postTaskId);
  if (!post || post.kind !== 'post') throw new ApiError('Tarefa de post não encontrada.', 404);
  const art = await repo.findArtTask(workspaceId, postTaskId);
  return art ? toArtView(art) : null;
}

// ---------------------------------------------------------------- a geração

const FAILED_UNKNOWN = 'A arte não foi gerada por um erro inesperado. Tente de novo em instantes.';

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/** O formato da arte: o que o Redator escolheu; se sumiu da lista, o padrão do formato do briefing. */
function formatOf(draft: PostDraft) {
  return getFormat(draft.formatoId) ?? getFormat(FORMAT_ID_OF[draft.formato]);
}

/** O que impede de gerar a arte, como erro 409 (ou null se pode seguir). Confere o post e a arte que já existe. */
function blockers(post: TaskRow, workspaceId: string, existing: TaskRow | null, now: Date): ApiError | null {
  if (post.workspaceId !== workspaceId) return new ApiError('Esta tarefa é de outra empresa.', 409);
  if (post.kind !== 'post') return new ApiError('Só um post de Pedidos recebe arte do Diretor de arte.', 409);
  if (post.estado !== 'aprovada') return new ApiError('Aprove o texto do post (em Aprovações) antes de pedir a arte.', 409);
  if (!readPostDraft(post.output)) return new ApiError('O rascunho deste post está vazio: não há texto para a arte.', 409);
  if (!existing) return null;
  if (existing.estado === 'falhou' || existing.estado === 'pendente') return null;
  if (existing.estado === 'em_andamento') {
    return now.getTime() - existing.updatedAt.getTime() > STALE_MS ? null : new ApiError('A arte deste post já está sendo gerada.', 409);
  }
  if (existing.estado === 'recusada') return new ApiError('A arte deste post foi recusada. Abra o post no Criar post para refazer.', 409);
  return new ApiError('Este post já tem arte; ela está em Aprovações ou já foi aprovada.', 409);
}

/**
 * Gera a arte de um post aprovado e a entrega ao dono. Erros que impedem de começar (post não aprovado, arte já existente,
 * teto diário, sem identidade visual) viram `ApiError` sem mexer em nada. Depois que começa, qualquer falha vira a tarefa
 * `arte` em `falhou` com uma nota em português (nunca a mensagem do provedor) e NADA é salvo no calendário.
 */
export async function generateArt(deps: ArtDeps, postTaskId: string): Promise<ArtTaskView> {
  const { repo, workspaceId } = deps;
  const now = (deps.now ?? (() => new Date()))();

  const post = await repo.findTask(workspaceId, postTaskId);
  if (!post) throw new ApiError('Tarefa de post não encontrada.', 404);
  const existing = await repo.findArtTask(workspaceId, postTaskId);
  const blocked = blockers(post, workspaceId, existing, now);
  if (blocked) throw blocked;
  const draft = readPostDraft(post.output) as PostDraft;
  const format = formatOf(draft);
  if (!format) throw new ApiError('O formato deste post não existe mais na lista de formatos.', 409);

  await deps.assertBudget(workspaceId);

  const brand = await repo.loadBrand(workspaceId);
  if (!brand) throw new ApiError('Cadastre a identidade visual da empresa (tela Identidade) antes de gerar a arte.', 409);

  const request = post.requestId ? await repo.findRequest(workspaceId, post.requestId) : null;
  const briefing = asRecord(request?.briefing) as Partial<Briefing>;

  const today = todayISO(now);
  const taken = new Set(await repo.takenKeys(workspaceId, today, addDays(today, SEARCH_DAYS + 1)));
  const choice = pickArtSlot({ prazo: asText(briefing.prazo), today, taken });

  const titulo = clip(`Arte: ${plainTitle(draft.titulo)}`, 200);
  const artId = await repo.claimArt(workspaceId, { postTaskId, requestId: post.requestId, titulo, existing, staleBefore: new Date(now.getTime() - STALE_MS) });
  if (!artId) throw new ApiError('A arte deste post já está sendo gerada.', 409);

  const fail = async (nota: string): Promise<ArtTaskView> => {
    await repo.finishArt(workspaceId, artId, { estado: 'falhou', nota, output: null });
    const row = await repo.findArtTask(workspaceId, postTaskId);
    return row ? toArtView(row) : { id: artId, requestId: post.requestId, postTaskId, titulo, estado: 'falhou', nota, arte: null, createdAt: now.toISOString() };
  };

  if (!choice) return fail(`Não achei um dia livre nos próximos ${SEARCH_DAYS} dias para este post. Libere um dia no Calendário e tente de novo.`);

  let image: ArtImage;
  try {
    image = await deps.generate({ draft, brand, date: choice.date });
  } catch (error) {
    if (error instanceof ArtImageError) return fail(error.message);
    // Só o nome do erro: a mensagem do provedor pode carregar chave ou endereço
    console.warn('Falha inesperada ao gerar a arte:', error instanceof Error ? error.name : 'erro desconhecido');
    return fail(FAILED_UNKNOWN);
  }

  let saved: { postId: string };
  try {
    saved = await repo.savePost(workspaceId, {
      date: choice.date,
      slot: choice.slot,
      titulo: clip(plainTitle(draft.titulo), 255),
      layout: draft.layout,
      formatId: format.id,
      legenda: clip(draft.legenda, 5000),
      usedProvider: clip(draft.provider, 120),
      imageProvider: clip(image.provider, 160),
      imageWarning: clip(image.warning, 1000),
      imagePrompt: clip(image.prompt, 4000),
      imageJson: JSON.stringify(image.json, null, 2),
      postPrompt: image.postPrompt,
      postJson: JSON.stringify(image.postJson, null, 2),
      brandJson: image.brandJson,
      imageType: image.type,
      image: image.bytes,
      entry: { objetivo: clip(asText(briefing.objetivo), 200), detalhes: clip(draft.tema ? `Arte do Diretor de arte para o pedido: ${draft.tema}` : 'Arte do Diretor de arte.', 600) }
    });
  } catch (error) {
    if (error instanceof ApiError) return fail(error.status === 409 ? 'Esse dia do calendário foi ocupado enquanto a arte era feita. Tente de novo.' : error.message);
    console.warn('Falha ao salvar a arte no calendário:', error instanceof Error ? error.name : 'erro desconhecido');
    return fail('A arte ficou pronta, mas não foi possível salvá-la no calendário. Tente de novo.');
  }

  const output: ArtOutput = { postId: saved.postId, date: choice.date, slot: choice.slot, formatId: format.id, titulo: plainTitle(draft.titulo), imageProvider: image.provider };
  // AD-8: a arte SEMPRE espera o dono (`needsApproval` pede para `arte`). O post já está no calendário como rascunho.
  const nota = placementNote(choice, image.warning);
  await repo.finishArt(workspaceId, artId, { estado: 'aguardando_aprovacao', output, nota });
  const row = await repo.findArtTask(workspaceId, postTaskId);
  return row
    ? toArtView(row)
    : { id: artId, requestId: post.requestId, postTaskId, titulo, estado: 'aguardando_aprovacao', nota, arte: { ...output, imagem: artImageHref(output.date, output.slot) }, createdAt: now.toISOString() };
}

const dayLabel = (date: string): string => date.split('-').reverse().join('/');

/** Uma linha para o dono quando o dia não foi o do prazo, ou quando o texto da arte não pôde ser conferido. */
export function placementNote(choice: SlotChoice, warning: string): string | null {
  const parts: string[] = [];
  if (choice.prazoRecusado) parts.push(`O prazo (${dayLabel(choice.prazoRecusado)}) não pôde ser usado (o dia já passou ou estava ocupado); o post ficou em ${dayLabel(choice.date)}.`);
  if (warning) parts.push(warning);
  return parts.length ? parts.join(' ') : null;
}
