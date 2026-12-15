// Repositório da conta do Instagram sobre o Prisma. Só use no servidor.
import { getPrisma } from '@/lib/prisma';
import type { AccountRepo, StoredAccount } from '@/lib/publishing/instagram-account';

const select = { igUserId: true, username: true, tokenCifrado: true, estado: true, motivo: true, createdAt: true } as const;

/**
 * Um erro do Prisma pode trazer na mensagem os dados que se tentava gravar, e a rota imprime o erro no log (INV-2).
 * Devolve um erro novo com o mesmo texto e código, sem o valor secreto e sem a cadeia de causas original.
 */
export function withoutSecret(error: unknown, secret: string): Error {
  const source = error as { message?: unknown; code?: unknown };
  const message = typeof source?.message === 'string' ? source.message.split(secret).join('[token cifrado]') : 'Erro ao gravar a conta.';
  const clean = new Error(message) as Error & { code?: unknown };
  if (typeof source?.code === 'string' || typeof source?.code === 'number') clean.code = source.code;
  return clean;
}

export function prismaAccountRepo(): AccountRepo {
  const prisma = getPrisma();
  return {
    async find(workspaceId): Promise<StoredAccount | null> {
      return prisma.instagramAccount.findFirst({ where: { workspaceId }, orderBy: { createdAt: 'desc' }, select });
    },
    async replace(workspaceId, data): Promise<StoredAccount> {
      try {
        const [, created] = await prisma.$transaction([
          prisma.instagramAccount.deleteMany({ where: { workspaceId } }),
          prisma.instagramAccount.create({ data: { workspaceId, ...data }, select })
        ]);
        return created;
      } catch (error) {
        throw withoutSecret(error, data.tokenCifrado);
      }
    },
    async remove(workspaceId) {
      await prisma.instagramAccount.deleteMany({ where: { workspaceId } });
    },
    async markState(workspaceId, tokenCifrado, estado, motivo) {
      try {
        const { count } = await prisma.instagramAccount.updateMany({ where: { workspaceId, tokenCifrado }, data: { estado, motivo } });
        return count > 0;
      } catch (error) {
        throw withoutSecret(error, tokenCifrado);
      }
    }
  };
}
