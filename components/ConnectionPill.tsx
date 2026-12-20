'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { refreshAccountView, useAccountView } from '@/hooks/use-account-view';
import type { AccountView } from '@/lib/publishing/types';
import { cn } from '@/lib/utils';

type Tone = 'ok' | 'warn' | 'bad' | 'idle';

/** Pílula: no celular (até 899 px) mostra só o ponto de cor, num alvo de toque de 44 px. */
const PILL =
  'inline-flex items-center gap-2 min-h-9 px-3.5 border border-line rounded-full bg-surface text-ink text-[0.8125rem] font-medium no-underline whitespace-nowrap hover:border-line-strong [@media(max-width:899px)]:justify-center [@media(max-width:899px)]:min-w-11 [@media(max-width:899px)]:min-h-11 [@media(max-width:899px)]:px-3';
const HIDE_ON_PHONE = '[@media(max-width:899px)]:hidden';
/** Cor do ponto e do estado por situação da conexão. */
const DOT: Record<Tone, string> = { ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-danger', idle: 'bg-line-strong' };
const STATE: Record<Tone, string> = { ok: 'text-ok', warn: 'text-warn-text', bad: 'text-danger', idle: 'text-ok' };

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
  const account = useAccountView();

  useEffect(() => refreshAccountView(), [pathname]);

  const { text, tone, hint, state } = describe(account);
  return (
    <Link href="/instagram" className={PILL} data-tone={tone} aria-label={hint} title={hint}>
      <i className={cn('size-2 rounded-full', DOT[tone])} aria-hidden="true" />
      <span className={HIDE_ON_PHONE}>{text}</span>
      {state && <span className={cn('text-[0.75rem] font-medium', STATE[tone], HIDE_ON_PHONE)}>{state}</span>}
    </Link>
  );
}
