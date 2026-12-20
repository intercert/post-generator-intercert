'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ICON_SPARKLE } from '@/components/ui/NavIcons';
import { useDemoMode } from '@/lib/use-demo';
import { cn } from '@/lib/utils';
import { BTN_PRIMARY_FULL, BTN_QUIET_FULL } from '@/components/styles';

/**
 * Cartão do painel (bento). Na impressão do relatório (`.rp-doc`) vira uma caixa cinza-clara, sem sombra, que não parte entre páginas.
 * Quem usa pode passar `className`: o que vier dele vence (tailwind-merge) e as classes de CSS antigo também.
 */
const CARD =
  'relative flex flex-col gap-5 min-w-0 p-6 overflow-hidden border border-line rounded-(--radius-card) bg-surface in-[.rp-doc]:print:border-[#cfcfcf] in-[.rp-doc]:print:bg-white in-[.rp-doc]:print:shadow-none in-[.rp-doc]:print:break-inside-avoid';
/** Linha do esqueleto de carregamento (a primeira é o título, a segunda o número, a terceira o gráfico). */
const SKELETON_LINE = 'block h-4 rounded-lg bg-surface-variant motion-safe:animate-[pn-pulse_1.4s_ease-in-out_infinite]';

/** Cartão do painel (bento). */
export function Card({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <article className={cn(CARD, className)} aria-label={label}>
      {children}
    </article>
  );
}

/** Rótulo pequeno em fonte mono e maiúsculas, o "ALCANCE POR DIA" do desenho. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="text-muted font-mono text-[0.75rem] font-medium tracking-[0.06em] uppercase">{children}</span>;
}

/** Chip com a dica de IA ("Picos às terças e quintas às 19h"). Aqui é texto fixo do exemplo. */
export function InsightChip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 border border-line rounded-full bg-surface-high text-ink text-[0.75rem] font-medium [&_svg]:size-[13px] [&_svg]:text-accent-text">
      {ICON_SPARKLE}
      {children}
    </span>
  );
}

/**
 * Faixa dos dados de exemplo: cor de alerta, borda cheia e presa no topo enquanto a tela rola, para nenhum número
 * inventado passar por real (nem numa captura de tela). Sai também na impressão.
 */
export function DemoBanner({ children, actionLabel, onAction }: { children: ReactNode; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="sticky top-2 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 border-2 border-warn rounded-[14px] bg-warn-wash text-ink text-[0.9375rem] shadow-(--shadow-float) print:static print:shadow-none" role="note">
      <span className="rounded-full border border-warn px-3 py-1 text-warn-text font-mono text-[0.75rem] font-semibold tracking-[0.06em] uppercase">Exemplo</span>
      <span className="flex-[1_1_16rem]">{children}</span>
      {actionLabel && (
        <button type="button" className={cn(BTN_QUIET_FULL, 'ml-auto [@media(max-width:639px)]:min-h-11 print:hidden!')} onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/** A faixa das telas de números, com a saída do modo de exemplo. */
export function DemoNote() {
  const { setDemo } = useDemoMode();
  return (
    <DemoBanner actionLabel="Sair do exemplo" onAction={() => setDemo(false)}>
      <strong className="font-semibold">Dados de exemplo.</strong> Estes números são inventados e não são da sua conta.
    </DemoBanner>
  );
}

/** Estado vazio de uma tela de números: sem exemplo e sem coleta ainda. */
export function NoDataState({ title = 'Ainda não temos os números desta conta', example = true, children }: { title?: string; example?: boolean; children?: ReactNode }) {
  const { setDemo } = useDemoMode();
  return (
    <div className="flex flex-col items-start gap-2.5 max-w-[600px] p-8 border border-line rounded-(--radius-card) bg-surface">
      <span className="grid place-items-center size-11 mb-1.5 border border-line rounded-full bg-surface-high text-accent-text" aria-hidden="true">
        {ICON_SPARKLE}
      </span>
      <h2 className="font-display text-[1.375rem] font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="text-muted text-[0.9375rem]">{children ?? 'A primeira leitura do Instagram libera os gráficos e as recomendações de horário. Ela chega com a coleta da conta.'}</p>
      <div className="flex flex-wrap gap-2 mt-2 in-[.rp-doc]:print:hidden!">
        {example && (
          <button type="button" className={BTN_PRIMARY_FULL} onClick={() => setDemo(true)}>
            Ver um exemplo
          </button>
        )}
        <Link className={BTN_QUIET_FULL} href="/instagram">
          Conferir a conexão
        </Link>
      </div>
    </div>
  );
}

/** Esqueleto de carregamento, na forma do que vem depois. */
export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div className={cn(CARD, 'gap-3', className)} aria-hidden="true">
      <i className={cn(SKELETON_LINE, 'w-2/5')} />
      <i className={cn(SKELETON_LINE, 'w-[24%] h-7')} />
      <i className={cn(SKELETON_LINE, 'w-full h-24')} />
    </div>
  );
}

/** Frase de abertura de cada tela: o que importa em uma linha, com trechos em destaque. */
export function Sentence({ children }: { children: ReactNode }) {
  return <h2 className="max-w-[56rem] font-display text-[length:clamp(1.75rem,1rem_+_2.4vw,2.5rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-balance [.st-head>&]:flex-1">{children}</h2>;
}

export function Hot({ children }: { children: ReactNode }) {
  return <span className="text-accent-text">{children}</span>;
}

export function Underline({ children }: { children: ReactNode }) {
  return <span className="underline decoration-[color-mix(in_srgb,var(--brand)_45%,transparent)] decoration-2 underline-offset-[6px]">{children}</span>;
}
