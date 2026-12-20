import { Suspense } from 'react';
import Approval from './_components/Approval';
import type { ApprovalScreenProps } from './types';
import { CARD, NOTICE_TEXT, PAGE } from './ui';
import './aprovar.css';

// PÚBLICA (sem login, `proxy.ts`): o cliente vê o post e responde. Sem barra, menu nem chamadas ao painel (AppShell e
// BrandTheme a tratam como a tela de login). Sem cookies, sem scripts de terceiros; o endereço não vai em Referer nem
// em buscador. Esta página lê o link pelo mesmo núcleo e pelo mesmo limite de tentativas das rotas públicas.
export default function ApprovalScreen({ params }: ApprovalScreenProps) {
  return (
    <Suspense
      fallback={
        <main className={PAGE} aria-busy="true">
          <section className={`${CARD} items-start`}>
            <p className={NOTICE_TEXT}>Abrindo o post…</p>
          </section>
        </main>
      }
    >
      <Approval params={params} />
    </Suspense>
  );
}
