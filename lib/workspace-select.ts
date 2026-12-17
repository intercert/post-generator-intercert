// Qual empresa vale num pedido: a regra pura, sem banco nem Next. O cookie é só uma preferência vinda do navegador;
// quem decide é esta função, com a lista de empresas que o servidor conferiu no banco.

/** Cookie `httpOnly` com o id do cliente ativo. */
export const ACTIVE_CLIENT_COOKIE = 'cliente_ativo';

/** Um ano, em segundos: a escolha do cliente fica entre uma visita e outra. */
export const ACTIVE_CLIENT_MAX_AGE = 60 * 60 * 24 * 365;

export interface WorkspaceCandidate {
  id: string;
  /** Cliente inativo some do seletor e não pode ser o ativo; os dados dele ficam no banco. */
  ativo: boolean;
}

/**
 * Empresa do pedido: a do cookie quando ela existe na lista e está ativa; senão a padrão.
 * Cookie ausente, vazio, de empresa que não existe mais ou de cliente inativo caem na padrão.
 */
export function chooseWorkspaceId(input: { cookie: string | null | undefined; workspaces: readonly WorkspaceCandidate[]; defaultId: string }): string {
  const wanted = typeof input.cookie === 'string' ? input.cookie.trim() : '';
  if (!wanted) return input.defaultId;
  const found = input.workspaces.find((w) => w.id === wanted);
  return found && found.ativo ? found.id : input.defaultId;
}
