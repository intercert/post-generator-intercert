'use client';

import './globals.css';
import { useEffect } from 'react';
import { BTN_PRIMARY_FULL } from '@/components/styles';

/** Falha no layout raiz (o app/error.tsx não a alcança): esta página substitui tudo, com o próprio <html>. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body>
        <title>Algo deu errado</title>
        <main className="flex flex-col items-start gap-3 max-w-[600px] mx-auto my-10 px-4">
          <h1 className="text-[1.75rem] font-semibold tracking-[-0.02em]">Algo deu errado</h1>
          <p className="text-muted">Tente de novo. Se continuar, recarregue a página daqui a alguns minutos.</p>
          <button type="button" className={BTN_PRIMARY_FULL} onClick={() => retry()}>
            Tentar de novo
          </button>
        </main>
      </body>
    </html>
  );
}
