'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { apiJson } from '@/lib/api-client';
import type { AccountView } from '@/lib/publishing/types';

type Tone = 'ok' | 'warn' | 'bad' | 'idle';

function describe(account: AccountView | null | undefined): { text: string; tone: Tone; hint: string; state?: string } {
  if (account === undefined) return { text: 'Instagram', tone: 'idle', hint: 'Conferindo a conexão do Instagram' };
  if (account === null) return { text: 'Instagram', tone: 'idle', hint: 'Não foi possível conferir a conexão' };
  if (!account.conectada) return { text: 'Conectar Instagram', tone: 'idle', hint: 'Nenhuma conta conectada' };
  const handle = `@${account.username}`;
  if (account.estado === 'conectada') return { text: handle, tone: 'ok', hint: `${handle}: conectada`, state: 'Conectada' };
  if (account.estado === 'perto_de_vencer') return { text: handle, tone: 'warn', hint: `${handle}: o acesso está perto de vencer`, state: 'Vence logo' };
  return { text: handle, tone: 'bad', hint: `${handle}: o Instagram recusou o acesso, reconecte a conta`, state: 'Reconectar' };
}

/**
 * Pílula da barra superior com a conta e o estado do token. Lê só a visão da conta (o token nunca chega
 * ao navegador) e confere de novo a cada troca de tela, para refletir uma conexão recém-feita.
 */
export default function ConnectionPill() {
  const pathname = usePathname();
  // undefined: carregando; null: falhou; AccountView: resposta
  const [account, setAccount] = useState<AccountView | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    apiJson<AccountView>('/api/instagram/account', { cache: 'no-store' })
      .then((view) => alive && setAccount(view))
      .catch(() => alive && setAccount(null));
    return () => {
      alive = false;
    };
  }, [pathname]);

  const { text, tone, hint, state } = describe(account);
  return (
    <Link href="/instagram" className="conn-pill" data-tone={tone} aria-label={hint} title={hint}>
      <i className="conn-dot" aria-hidden="true" />
      <span>{text}</span>
      {state && <span className="conn-state">{state}</span>}
    </Link>
  );
}
