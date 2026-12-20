'use client';

import { useState } from 'react';
import { CARD, EYEBROW, HINT, btn } from '@/styles/agencia';
import { analyze, patchPipeline } from '@/screens/Pipelines/store';
import ErrorLine from '@/screens/Pipelines/_components/ErrorLine';
import { useAction } from '@/screens/Pipelines/use-action';
import type { OverviewProps } from './types';

const num = (v: number | null | undefined) => (v == null ? '—' : v.toLocaleString('pt-BR'));

const FIELD_NAME = { legenda: 'legenda', cta: 'chamada (CTA)', verba: 'verba', publico: 'público', quando: 'quando publicar' } as const;

/** Números do pipeline e o que a IA percebeu. */
export default function Overview({ pipeline }: OverviewProps) {
  const { busy, error, run } = useAction();
  const [analyzing, setAnalyzing] = useState(false);
  const { metricas, resultado, analise } = pipeline;
  const sugestao = analise?.sugestao;
  const numbers = [
    ['Alcance', num(metricas?.alcance)],
    ['Salvamentos', num(metricas?.salvamentos)],
    ['Curtidas', num(metricas?.curtidas)],
    ['Comentários', num(metricas?.comentarios)],
    ['Gasto', resultado.gasto === null ? '—' : resultado.gasto.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })],
    ['Contatos', num(resultado.contatos)],
    ['Vendas', num(resultado.vendas)]
  ];

  async function analyzeNow() {
    setAnalyzing(true);
    await run(() => analyze(pipeline.id));
    setAnalyzing(false);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 min-[1000px]:grid-cols-2">
      <section className={`${CARD} gap-3`} aria-label="Números">
        <h2 className="font-display text-[1.0625rem] font-semibold">Números</h2>
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2 m-0">
          {numbers.map(([term, value]) => (
            <div key={term} className="min-w-0 px-3 py-2 border border-line rounded-(--radius-control) bg-surface-high">
              <dt className="text-muted text-[0.75rem]">{term}</dt>
              <dd className="m-0 font-mono text-[1.0625rem] font-medium [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
        <p className={HINT}>
          {metricas ? `Instagram coletado em ${new Date(metricas.coletadoEm).toLocaleDateString('pt-BR')}.` : 'Escolha a publicação do Instagram no passo 5 para ver os números dela.'} “—” é número que ainda não existe.
        </p>
      </section>

      <section className={`${CARD} gap-3`} aria-label="O que a IA percebeu">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[1.0625rem] font-semibold">O que a IA percebeu</h2>
          <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => void analyzeNow()}>
            {analyzing ? 'Analisando…' : 'Analisar agora'}
          </button>
        </div>
        <p className="text-[0.9375rem] [overflow-wrap:anywhere]">{analise?.percebido ?? 'Ainda não há análise. Toque em “Analisar agora” quando quiser.'}</p>
        {sugestao && (
          <div className="flex flex-col gap-2 px-4 py-3 border border-accent rounded-(--radius-control) bg-accent-wash [overflow-wrap:anywhere]">
            <span className={EYEBROW}>Sugestão de mudança: {FIELD_NAME[sugestao.campo]}</span>
            <p className="text-[0.9375rem] font-semibold whitespace-pre-wrap">{sugestao.valor}</p>
            <p className={HINT}>{sugestao.porque}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn('primary', 'sm')} disabled={busy} onClick={() => void run(() => patchPipeline(pipeline.id, { aplicarSugestao: true }))}>
                Aplicar na próxima postagem
              </button>
              <button type="button" className={btn('quiet', 'sm')} disabled={busy} onClick={() => void run(() => patchPipeline(pipeline.id, { aplicarSugestao: false }))}>
                Ignorar
              </button>
            </div>
          </div>
        )}
        {analise && <p className={HINT}>Análise de {new Date(analise.geradaEm).toLocaleDateString('pt-BR')}.</p>}
        <ErrorLine>{error}</ErrorLine>
      </section>
    </div>
  );
}
