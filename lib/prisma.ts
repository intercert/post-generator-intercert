// Cliente do Prisma (MySQL/MariaDB) para as rotas de API. Só use no servidor.
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '@/generated/prisma/client';
import { readDbEnv } from '@/lib/db-env';

// Em desenvolvimento o Next recarrega os módulos; guardar o cliente no global evita abrir uma conexão nova a cada recarga.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const db = readDbEnv();
  const adapter = new PrismaMariaDb({
    host: db.host,
    port: db.port,
    user: db.user,
    password: db.password,
    database: db.database,
    connectionLimit: 5,
    // Servidor fora do ar ou de outra rede: falha em poucos segundos em vez de deixar a tela esperando
    connectTimeout: 5000,
    acquireTimeout: 6000,
    // MySQL 8 usa a senha "caching_sha2". Depois que o servidor reinicia (ou na primeira conexão), ela exige TLS ou que o
    // cliente peça a chave pública do servidor; sem isto o login falha com ER_CANNOT_RETRIEVE_RSA_KEY.
    // Para recusar essa troca de chave (por exemplo, se a rede não for confiável), use DB_ALLOW_PUBLIC_KEY_RETRIEVAL=false.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL?.trim().toLowerCase() !== 'false'
  });
  return new PrismaClient({ adapter });
}

export function getPrisma(): PrismaClient {
  globalForPrisma.prisma ??= createClient();
  return globalForPrisma.prisma;
}
