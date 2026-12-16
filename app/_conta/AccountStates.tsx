'use client';

import { SkeletonCard } from '@/components/painel/ui';

/** Esqueleto de uma tela de números enquanto a leitura chega. */
export function LoadingGrid() {
  return (
    <section className="pn-grid" aria-busy="true" aria-label="Carregando">
      <SkeletonCard className="pn-span-8 pn-row-2" />
      <SkeletonCard className="pn-span-4" />
      <SkeletonCard className="pn-span-4" />
      <SkeletonCard className="pn-span-8" />
    </section>
  );
}

/** A leitura falhou: mostra o motivo e deixa tentar de novo. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="pn-empty" role="alert">
      <h2>Não foi possível ler os números da conta</h2>
      <p>{message}</p>
      <div className="pn-empty-actions">
        <button type="button" className="btn btn-primary" onClick={onRetry}>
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
    <div className="pn-demo" role="alert">
      <span className="pn-demo-dot" aria-hidden="true" />
      <span>
        <strong>A conta do Instagram está {estado}.</strong> Os números abaixo são da última coleta; reconecte no menu Instagram para atualizar.
      </span>
    </div>
  );
}
