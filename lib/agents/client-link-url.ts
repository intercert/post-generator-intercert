// O endereço do link que o dono manda ao cliente: PUBLIC_BASE_URL + /aprovar/<código>. Puro.
import { ApiError } from '@/lib/api-error';

/** O endereço público do painel, sem a barra final. Sem ele (ou sem HTTPS) o cliente não abre o link. */
export function clientLinkBase(env: Record<string, string | undefined> = process.env): string {
  const raw = env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '');
  if (!raw || !/^https:\/\/[^\s/]+$/.test(raw)) {
    console.error('Link do cliente: defina PUBLIC_BASE_URL no servidor com o endereço HTTPS do painel e reinicie o app.');
    throw new ApiError(
      'O endereço público do painel não está configurado, então o link não abriria para o cliente. Avise quem cuida do sistema.',
      503
    );
  }
  return raw;
}

export const clientLinkUrl = (base: string, codigo: string): string => `${base}/aprovar/${codigo}`;
