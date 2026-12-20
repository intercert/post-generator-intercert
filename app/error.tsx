'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { BTN_PRIMARY_FULL, BTN_QUIET_FULL } from '@/components/styles';

/** Falha inesperada de uma tela: aviso em português, sem detalhe técnico (ele vai para o console). */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  // O cliente que abre /aprovar/<código> não tem login: para ele não há "início"
  const publicPage = usePathname().startsWith('/aprovar/');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex flex-col items-start gap-3 max-w-[600px] mx-auto my-10 px-4">
      <h1 className="font-display text-[1.75rem] font-semibold tracking-[-0.02em]">Algo deu errado nesta tela</h1>
      <p className="text-muted">Tente de novo. Se continuar, recarregue a página daqui a alguns minutos.</p>
      <div className="flex flex-wrap gap-2 mt-2">
        <button type="button" className={BTN_PRIMARY_FULL} onClick={() => retry()}>
          Tentar de novo
        </button>
        {!publicPage && (
          <Link className={BTN_QUIET_FULL} href="/">
            Voltar ao início
          </Link>
        )}
      </div>
    </main>
  );
}
