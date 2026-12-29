// O repositório das sugestões de agentes sobre o Prisma (servidor). A regra de decidir fica em `suggestions.ts`, que não
// conhece o banco; aqui só entram as consultas e a gravação atômica da aprovação.
import { Prisma } from '@/generated/prisma/client';
import { ApiError } from '@/lib/api-error';
import { entryToData } from '@/lib/db-mappers';
import { getPrisma } from '@/lib/prisma';
import { STRATEGIST_AGENT, type Proposal } from '@/lib/agents/strategist';
import { type SuggestionRepo, type SuggestionRow } from '@/lib/agents/suggestions';
import { ENTRY_LIMITS, isDateMarker, parseSlot, type Slot } from '@/lib/calendar';
import { entryFromRow } from '@/lib/db-mappers';

const isUniqueViolation = (error: unknown) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

export function prismaSuggestionRepo(): SuggestionRepo {
  const prisma = getPrisma();
  return {
    async find(workspaceId, id) {
      return (await prisma.agentSuggestion.findFirst({ where: { id, workspaceId } })) as SuggestionRow | null;
    },
    async takenSlots(workspaceId, date) {
      const rows = await prisma.calendarEntry.findMany({ where: { workspaceId, date } });
      // A data comemorativa sem pedido não ocupa vaga
      return rows.filter((r) => { const e = entryFromRow(r); return !e || !isDateMarker(e); }).map((r) => parseSlot(r.slot)).filter((s): s is Slot => s !== null);
    },
    async approve(workspaceId, row, entry, edit) {
      try {
        return await prisma.$transaction(async (tx) => {
          // Se a vaga é a de uma data comemorativa, o post entra nela e a data continua anotada
          const found = await tx.calendarEntry.findFirst({ where: { workspaceId, date: entry.date, slot: entry.slot } });
          const marker = found ? entryFromRow(found) : null;
          const created =
            found && marker && isDateMarker(marker)
              ? await tx.calendarEntry.update({
                  where: { id: found.id },
                  data: entryToData({ ...entry, ocasioes: [...new Set([...entry.ocasioes, ...marker.ocasioes])].slice(0, ENTRY_LIMITS.ocasioes) }),
                  select: { id: true }
                })
              : await tx.calendarEntry.create({ data: { workspaceId, ...entryToData(entry) }, select: { id: true } });
          const updated = await tx.agentSuggestion.update({
            where: { id: row.id },
            data: {
              status: 'aprovada',
              calendarEntryId: created.id,
              ...(edit ? { tema: edit.tema, formato: edit.formato, objetivo: edit.objetivo, date: edit.date } : {}),
              slot: entry.slot
            }
          });
          return { entryId: created.id, row: updated as SuggestionRow };
        });
      } catch (error) {
        if (isUniqueViolation(error)) throw new ApiError('Esse dia acabou de ser ocupado por outro post. Escolha outro dia.', 409);
        throw error;
      }
    },
    async refuse(workspaceId, id) {
      const { count } = await prisma.agentSuggestion.updateMany({ where: { id, workspaceId, status: 'sugerida' }, data: { status: 'recusada' } });
      if (count === 0) throw new ApiError('Esta sugestão já foi decidida.', 409);
      return (await prisma.agentSuggestion.findFirstOrThrow({ where: { id, workspaceId } })) as SuggestionRow;
    }
  };
}

/** Grava as propostas como `sugerida`, todas numa rodada nova. */
export async function saveBatch(workspaceId: string, batchId: string, proposals: readonly Proposal[]): Promise<SuggestionRow[]> {
  const prisma = getPrisma();
  return (await prisma.$transaction(
    proposals.map((p) =>
      prisma.agentSuggestion.create({
        data: {
          workspaceId,
          agent: STRATEGIST_AGENT,
          date: p.date,
          slot: 1,
          tema: p.tema,
          formato: p.formato,
          objetivo: p.objetivo,
          ocasiao: p.ocasiao,
          justificativa: p.justificativa,
          status: 'sugerida',
          batchId
        }
      })
    )
  )) as SuggestionRow[];
}

/** As sugestões do Estrategista num mês (YYYY-MM), da data mais próxima à mais distante. */
export async function listMonth(workspaceId: string, month: string): Promise<SuggestionRow[]> {
  return (await getPrisma().agentSuggestion.findMany({
    where: { workspaceId, agent: STRATEGIST_AGENT, date: { startsWith: month } },
    orderBy: [{ createdAt: 'desc' }, { date: 'asc' }]
  })) as SuggestionRow[];
}
