import { headers } from 'next/headers';
import { connection } from 'next/server';
import { ApiError } from '@/lib/api-error';
import { LinkAnsweredError, lookup } from '@/lib/agents/client-approval';
import { approvalDeps } from '@/lib/agents/client-approval-repo';
import { guarded } from '@/lib/agents/client-approval-http';
import type { Outcome } from './types';

export async function open(codigo: string): Promise<Outcome> {
  // Lê o relógio, o IP e o banco: só em tempo de pedido, nunca na pré-renderização
  await connection();
  try {
    const view = await guarded(await headers(), codigo, 'ver', () => lookup(approvalDeps(), codigo));
    return { tipo: 'ok', view };
  } catch (error) {
    if (error instanceof LinkAnsweredError) return { tipo: 'respondido', decisao: error.decisao };
    if (error instanceof ApiError && error.status === 404) return { tipo: 'indisponivel' };
    if (error instanceof ApiError && error.status === 429) return { tipo: 'muitas' };
    console.error('Erro ao abrir a aprovação do cliente:', error);
    return { tipo: 'erro' };
  }
}
