'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ICON_SPARKLE } from '@/components/nav-icons';
import { useDemoMode } from '@/lib/use-demo';

/** Cartão do painel (bento). */
export function Card({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <article className={`pn-card ${className}`.trim()} aria-label={label}>
      {children}
    </article>
  );
}

/** Rótulo pequeno em fonte mono e maiúsculas, o "ALCANCE POR DIA" do desenho. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="pn-eyebrow">{children}</span>;
}

/** Chip com a dica de IA ("Picos às terças e quintas às 19h"). Aqui é texto fixo do exemplo. */
export function InsightChip({ children }: { children: ReactNode }) {
  return (
    <span className="pn-insight">
      {ICON_SPARKLE}
      {children}
    </span>
  );
}

/** Faixa que avisa que os números são de exemplo e deixa desligar. */
export function DemoNote() {
  const { setDemo } = useDemoMode();
  return (
    <div className="pn-demo" role="note">
      <span className="pn-demo-dot" aria-hidden="true" />
      <span>
        <strong>Dados de exemplo.</strong> Os números reais chegam quando a coleta da conta estiver ligada.
      </span>
      <button type="button" onClick={() => setDemo(false)}>
        Ver como fica sem exemplo
      </button>
    </div>
  );
}

/** Estado vazio de uma tela de números: sem exemplo e sem coleta ainda. */
export function NoDataState({ title = 'Ainda não temos os números desta conta', children }: { title?: string; children?: ReactNode }) {
  const { setDemo } = useDemoMode();
  return (
    <div className="pn-empty">
      <span className="pn-empty-icon" aria-hidden="true">
        {ICON_SPARKLE}
      </span>
      <h2>{title}</h2>
      <p>{children ?? 'A primeira leitura do Instagram libera os gráficos e as recomendações de horário. Ela chega com a coleta da conta.'}</p>
      <div className="pn-empty-actions">
        <button type="button" className="btn btn-primary" onClick={() => setDemo(true)}>
          Ver com dados de exemplo
        </button>
        <Link className="btn btn-quiet" href="/instagram">
          Conferir a conexão
        </Link>
      </div>
    </div>
  );
}

/** Esqueleto de carregamento, na forma do que vem depois. */
export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <div className={`pn-card pn-skeleton ${className}`.trim()} aria-hidden="true">
      <i />
      <i />
      <i />
    </div>
  );
}

/** Frase de abertura de cada tela: o que importa em uma linha, com trechos em destaque. */
export function Sentence({ children }: { children: ReactNode }) {
  return <h1 className="pn-sentence">{children}</h1>;
}

export function Hot({ children }: { children: ReactNode }) {
  return <span className="pn-hot">{children}</span>;
}

export function Underline({ children }: { children: ReactNode }) {
  return <span className="pn-underline">{children}</span>;
}
