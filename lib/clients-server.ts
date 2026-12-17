// Consultas e gravações dos clientes (Workspace + ClientProfile). Só no servidor. Nada aqui lê nem devolve token:
// da conta do Instagram só se pergunta se existe.
import { ApiError } from '@/lib/api-error';
import {
  DEFAULT_WORKSPACE_SLUG,
  EMPTY_FICHA,
  MAX_CLIENTS,
  monthPrefix,
  parseClientName,
  parseProfileInput,
  slugify,
  uniqueSlug,
  type ClientCard,
  type ClientDetail,
  type ClientFicha,
  type ProfileInput
} from '@/lib/clients';
import type { Prisma } from '@/generated/prisma/client';
import { getPrisma } from '@/lib/prisma';

type WorkspaceRow = {
  id: string;
  name: string;
  slug: string;
  clientProfile: { responsavel: string | null; email: string | null; telefone: string | null; site: string | null; instagram: string | null; notas: string | null; ativo: boolean } | null;
  _count: { instagramAccounts: number };
};

const WORKSPACE_SELECT = {
  id: true,
  name: true,
  slug: true,
  clientProfile: { select: { responsavel: true, email: true, telefone: true, site: true, instagram: true, notas: true, ativo: true } },
  // Conta com token ainda valendo; vencida ou revogada não conta como conectada
  _count: { select: { instagramAccounts: { where: { estado: { in: ['conectada', 'perto_de_vencer'] } } } } }
} satisfies Prisma.WorkspaceSelect;

function fichaOf(row: WorkspaceRow): ClientFicha {
  return row.clientProfile ? { ...row.clientProfile } : { ...EMPTY_FICHA };
}

function cardOf(row: WorkspaceRow, postsDoMes: number): ClientCard {
  const ficha = fichaOf(row);
  return {
    id: row.id,
    nome: row.name,
    slug: row.slug,
    ativo: ficha.ativo,
    responsavel: ficha.responsavel,
    instagram: ficha.instagram,
    instagramConectado: row._count.instagramAccounts > 0,
    postsDoMes
  };
}

async function postsOfMonth(workspaceIds: string[], now: Date): Promise<Map<string, number>> {
  if (workspaceIds.length === 0) return new Map();
  const rows = await getPrisma().post.groupBy({
    by: ['workspaceId'],
    where: { workspaceId: { in: workspaceIds }, date: { startsWith: monthPrefix(now) } },
    _count: { _all: true }
  });
  return new Map(rows.map((r) => [r.workspaceId, r._count._all]));
}

/** Todos os clientes (ativos e inativos), por nome. */
export async function listClients(now = new Date()): Promise<ClientCard[]> {
  const rows = (await getPrisma().workspace.findMany({ select: WORKSPACE_SELECT, orderBy: { name: 'asc' } })) as WorkspaceRow[];
  const counts = await postsOfMonth(
    rows.map((r) => r.id),
    now
  );
  return rows.map((r) => cardOf(r, counts.get(r.id) ?? 0));
}

/** A ficha de um cliente; ApiError 404 se a empresa não existe. */
export async function getClient(id: string, now = new Date()): Promise<ClientDetail> {
  const row = (await getPrisma().workspace.findUnique({ where: { id }, select: WORKSPACE_SELECT })) as WorkspaceRow | null;
  if (!row) throw new ApiError('Cliente não encontrado.', 404);
  const counts = await postsOfMonth([row.id], now);
  return {
    id: row.id,
    nome: row.name,
    slug: row.slug,
    padrao: row.slug === DEFAULT_WORKSPACE_SLUG,
    instagramConectado: row._count.instagramAccounts > 0,
    postsDoMes: counts.get(row.id) ?? 0,
    ficha: fichaOf(row)
  };
}

const isUniqueViolation = (error: unknown) => typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';

/**
 * Cria o cliente: empresa com slug único gerado do nome e a ficha. A identidade visual nasce em branco, como a da
 * empresa padrão (sem linha em `Brand`; a tela Identidade convida a preencher).
 */
export async function createClient(body: Record<string, unknown>, now = new Date()): Promise<ClientDetail> {
  const nome = parseClientName(body.nome);
  const { ativo: _ativo, ...semAtivo } = body;
  void _ativo;
  const ficha = parseProfileInput(semAtivo);
  const prisma = getPrisma();
  if ((await prisma.workspace.count()) >= MAX_CLIENTS) {
    throw new ApiError(`O painel já tem ${MAX_CLIENTS} clientes, o máximo. Desative os que não atende mais.`, 409);
  }
  const base = slugify(nome);
  for (let attempt = 0; attempt < 5; attempt++) {
    const taken = await prisma.workspace.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } });
    const slug = uniqueSlug(base, taken.map((t) => t.slug));
    try {
      const created = await prisma.workspace.create({ data: { name: nome, slug, clientProfile: { create: { ...ficha, ativo: true } } }, select: { id: true } });
      return await getClient(created.id, now);
    } catch (error) {
      // Outra criação pegou o mesmo slug entre a consulta e a gravação: tenta de novo com a lista nova
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new ApiError('Não consegui gerar um endereço único para este cliente. Tente de novo.', 409);
}

/** Atualiza a ficha (e o nome, se vier). Só mexe nos campos enviados. */
export async function updateClient(id: string, body: Record<string, unknown>, now = new Date()): Promise<ClientDetail> {
  const prisma = getPrisma();
  const current = await prisma.workspace.findUnique({ where: { id }, select: { id: true, slug: true } });
  if (!current) throw new ApiError('Cliente não encontrado.', 404);
  const data: ProfileInput = parseProfileInput(body);
  const nome = 'nome' in body ? parseClientName(body.nome) : null;
  if (data.ativo === false && current.slug === DEFAULT_WORKSPACE_SLUG) {
    throw new ApiError('Esta é a empresa padrão do painel: ela vale quando nenhum cliente está escolhido e não pode ser desativada.', 409);
  }
  if (nome !== null) await prisma.workspace.update({ where: { id }, data: { name: nome } });
  if (Object.keys(data).length > 0) {
    await prisma.clientProfile.upsert({ where: { workspaceId: id }, create: { workspaceId: id, ...data }, update: data });
  }
  return getClient(id, now);
}

/** O cliente existe e está ativo? Devolve o nome; ApiError 404 se não existe e 409 se está inativo. */
export async function activatableClient(id: string): Promise<{ id: string; nome: string }> {
  const row = await getPrisma().workspace.findUnique({ where: { id }, select: { id: true, name: true, clientProfile: { select: { ativo: true } } } });
  if (!row) throw new ApiError('Cliente não encontrado.', 404);
  if (row.clientProfile && !row.clientProfile.ativo) throw new ApiError('Este cliente está inativo. Reative-o na ficha para trabalhar com ele.', 409);
  return { id: row.id, nome: row.name };
}
