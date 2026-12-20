'use client';

import { apiJson, jsonRequest } from '@/lib/api-client';
import type { ClientCard } from '@/lib/clients';
import { createRemoteStore, useRemote, type RemoteState } from '@/lib/remote-store';

// Lista dos clientes e o ativo, para o seletor da barra superior. Cópia na tela; quem manda é o servidor.

export interface ClientsData {
  clients: ClientCard[];
  activeId: string | null;
}

export const clientsStore = createRemoteStore<ClientsData>({ clients: [], activeId: null }, () => apiJson<ClientsData>('/api/clientes', { cache: 'no-store' }));

export function useClients(): RemoteState<ClientsData> {
  return useRemote(clientsStore);
}

/**
 * Troca o cliente ativo e recarrega a página inteira: cada tela guarda dados da empresa anterior em memória
 * (identidade, calendário...), e a recarga completa é o jeito seguro de não misturar clientes.
 * Devolve a mensagem de erro, ou null se deu certo.
 */
export async function switchClient(id: string): Promise<string | null> {
  try {
    await apiJson('/api/clientes/ativo', jsonRequest('POST', { id }));
  } catch (err) {
    return err instanceof Error ? err.message : 'Não foi possível trocar de cliente.';
  }
  window.location.reload();
  return null;
}
