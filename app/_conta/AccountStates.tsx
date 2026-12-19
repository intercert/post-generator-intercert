'use client';

import { btn } from '@/app/_conta/estilos';
import { SkeletonCard } from '@/components/painel/ui';

/** Esqueleto de uma tela de números enquanto a leitura chega. */
export function LoadingGrid() {
  return (
    <section className="grid grid-cols-12 items-stretch gap-4" aria-busy="true" aria-label="Carregando">
      <SkeletonCard className="col-span-12 min-[1000px]:col-span-8 min-[1000px]:row-span-2" />
      <SkeletonCard className="col-span-12 min-[640px]:[@media(max-width:999px)]:col-span-6 min-[1000px]:col-span-4" />
      <SkeletonCard className="col-span-12 min-[640px]:[@media(max-width:999px)]:col-span-6 min-[1000px]:col-span-4" />
      <SkeletonCard className="col-span-12 min-[1000px]:col-span-8" />
    </section>
  );
}

/** A leitura falhou: mostra o motivo e deixa tentar de novo. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-2.5 max-w-[600px] p-8 border border-line rounded-(--radius-card) bg-surface" role="alert">
      <h2 className="font-display text-[1.375rem] font-semibold tracking-[-0.02em]">Não foi possível ler os números da conta</h2>
      <p className="text-muted text-[0.9375rem]">{message}</p>
      <div className="flex flex-wrap gap-2 mt-2">
        <button type="button" className={btn('primary')} onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    </div>
  );
}

/** Aviso quando o token foi recusado (INV-6): os números antigos continuam, mas não atualizam. */
export function RefusedNote({ estado }: { estado: string | null }) {
  if (estado !== 'vencida' && estado !== 'revogada') return null;
  return (
    <div
      className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 border border-dashed border-line-strong rounded-[14px] bg-surface text-muted text-[0.8125rem] [@media(max-width:639px)]:grid [@media(max-width:639px)]:grid-cols-[auto_minmax(0,1fr)] [@media(max-width:639px)]:items-start [@media(max-width:639px)]:gap-x-2.5 [@media(max-width:639px)]:gap-y-1.5"
      role="alert"
    >
      <span className="flex-none h-2 w-2 rounded-full bg-sched [@media(max-width:639px)]:mt-1.5" aria-hidden="true" />
      <span>
        <strong className="text-ink font-semibold">A conta do Instagram está {estado}.</strong> Os números abaixo são da última coleta; reconecte no menu Instagram para atualizar.
      </span>
    </div>
  );
}
