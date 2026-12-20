import Link from 'next/link';
import { BTN_PRIMARY_FULL } from '@/components/styles';

export const metadata = { title: 'Página não encontrada' };

/** Endereço que não existe. */
export default function NotFound() {
  return (
    <main className="flex flex-col items-start gap-3 max-w-[600px] mx-auto my-10 px-4">
      <h1 className="font-display text-[1.75rem] font-semibold tracking-[-0.02em]">Página não encontrada</h1>
      <p className="text-muted">O endereço não existe ou mudou de lugar.</p>
      <Link className={`${BTN_PRIMARY_FULL} mt-2`} href="/">
        Voltar ao início
      </Link>
    </main>
  );
}
