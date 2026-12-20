// A ficha para os prompts, no servidor.
import { prismaBusinessRepo } from '@/lib/business/repo';
import { businessText } from '@/lib/business/text';

/** NUNCA lança: sem banco, sem tabela ou com qualquer erro, devolve "" e a IA trabalha como antes. */
export async function loadBusinessText(workspaceId: string): Promise<string> {
  try {
    return businessText(await prismaBusinessRepo().find(workspaceId));
  } catch {
    return '';
  }
}
