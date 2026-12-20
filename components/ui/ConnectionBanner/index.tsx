'use client';

import Link from 'next/link';
import { isAccountRefused, useAccountView } from '@/hooks/use-account-view';

/** Faixa vermelha no topo quando a Meta recusou o token: nada é publicado nem medido até reconectar. */
export default function ConnectionBanner() {
  const account = useAccountView();
  if (!isAccountRefused(account)) return null;
  return (
    <div className="px-[clamp(16px,3vw,32px)] print:[body:has(.rp-doc)_&]:hidden!">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 max-w-[1360px] mx-auto px-5 py-3 rounded-full bg-danger text-white text-[0.875rem] [@media(max-width:639px)]:rounded-(--radius-card)" role="alert">
        <span>O Instagram recusou o acesso. Reconecte a conta para voltar a publicar e ver os números.</span>
        <Link href="/instagram" className="px-4 py-1.5 rounded-full bg-[#0a0a0b] text-[#f4f4f6] text-[0.8125rem] font-medium no-underline [@media(max-width:639px)]:inline-flex [@media(max-width:639px)]:items-center [@media(max-width:639px)]:min-h-11">Reconectar agora</Link>
      </div>
    </div>
  );
}
