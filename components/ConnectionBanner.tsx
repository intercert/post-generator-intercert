'use client';

import Link from 'next/link';
import { isAccountRefused, useAccountView } from '@/lib/use-account-view';

/** Faixa vermelha no topo quando a Meta recusou o token: nada é publicado nem medido até reconectar. */
export default function ConnectionBanner() {
  const account = useAccountView();
  if (!isAccountRefused(account)) return null;
  return (
    <div className="conn-banner-wrap">
      <div className="conn-banner" role="alert">
        <span>O Instagram recusou o acesso. Reconecte a conta para voltar a publicar e ver os números.</span>
        <Link href="/instagram">Reconectar agora</Link>
      </div>
    </div>
  );
}
