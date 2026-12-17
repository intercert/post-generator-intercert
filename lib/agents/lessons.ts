// Aprender com a recusa: quando o dono recusa algo e diz o motivo, a agência PROPÕE guardar uma lição curta. Sem IA: a
// lição é o próprio motivo, limpo. Nada é ativado sem o dono (AD-8): a proposta é gravada com `ativo: false` e origem
// `recusa`, e só vira regra se ele clicar em "Guardar".
import { MEMORY_MAX_ROWS, PENDING_MAX, TEXT_MAX, isProposal, oneLine, type MemoryRepo, type MemoryType } from '@/lib/agents/memory';

/** Motivos mais curtos que isto não ensinam nada ("ruim", "feio"). */
export const LESSON_MIN = 8;

export interface Lesson {
  tipo: Extract<MemoryType, 'evitar' | 'preferencia'>;
  texto: string;
}

/** Sem acentos, em minúsculas e sem pontuação: para comparar motivos. */
export const foldText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Motivos que não dizem o que mudar: "não gostei" não é uma lição. */
const GENERIC = new Set(['nao gostei', 'nao curti', 'nao gostei dele', 'nao gostei dela', 'nao ficou bom', 'nao ficou legal', 'nao quero', 'nao serve', 'sem motivo', 'nao sei', 'nao gostei do post']);

/** "prefiro…", "quero…" e "use…" são pedidos do que fazer; o resto é algo a evitar. */
const PREFERENCE_START = /^(prefiro|prefere|quero|queremos|use|usem|usar)\b/;

const capitalize = (text: string): string => (text ? text[0].toUpperCase() + text.slice(1) : text);

/** O motivo sem aspas em volta, sem HTML, em uma linha, sem ponto final e com a primeira letra maiúscula. */
export function cleanReason(raw: string): string {
  const flat = oneLine(raw).replace(/[<>]/g, '');
  const noDot = flat.replace(/^[\s"'“”‘’]+|[\s"'“”‘’.;,]+$/g, '');
  const cut = noDot.length > TEXT_MAX ? `${noDot.slice(0, TEXT_MAX - 1).trimEnd()}…` : noDot;
  return capitalize(cut);
}

/**
 * Propõe a lição de um motivo de recusa, ou null quando não há o que guardar: motivo vazio, curto demais (menos de 8
 * caracteres), genérico ("não gostei") ou igual a algo que a memória já tem (ativo, desligado ou ainda proposta).
 */
export function lessonFromReason(motivo: string | null | undefined, existing: readonly { texto: string }[] = []): Lesson | null {
  if (typeof motivo !== 'string') return null;
  const texto = cleanReason(motivo);
  if (texto.length < LESSON_MIN) return null;
  const folded = foldText(texto);
  if (!folded || GENERIC.has(folded)) return null;
  if (existing.some((e) => foldText(e.texto) === folded)) return null;
  return { tipo: PREFERENCE_START.test(folded) ? 'preferencia' : 'evitar', texto };
}

/**
 * Grava a proposta: `ativo: false`, origem `recusa`. Devolve true quando gravou. Não grava com a memória cheia nem com
 * propostas demais esperando o dono (ele decide primeiro). Quem chama engole o erro: a memória nunca derruba a recusa.
 */
export async function proposeLesson(repo: MemoryRepo, workspaceId: string, motivo: string | null | undefined): Promise<boolean> {
  if (!motivo) return false;
  const existing = await repo.list(workspaceId);
  if (existing.length >= MEMORY_MAX_ROWS || existing.filter(isProposal).length >= PENDING_MAX) return false;
  const lesson = lessonFromReason(motivo, existing);
  if (!lesson) return false;
  await repo.create(workspaceId, { tipo: lesson.tipo, texto: lesson.texto, origem: 'recusa', ativo: false });
  return true;
}
