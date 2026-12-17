'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import { Eyebrow } from '@/components/painel/ui';
import type { PeriodId } from '@/lib/account-view';
import { askAgencyHref, type AnalysisResponse, type AnalysisView, type Fact } from '@/lib/agents/analyst-types';
import { SUGGESTION_FORMAT_LABELS } from '@/lib/agents/suggestion-format';
import { analysisUrl, requestAnalysis } from './analyst-client';
import './analista.css';

const STEPS = ['Lendo os números da conta…', 'Comparando com o período anterior…', 'Escrevendo a explicação…'] as const;
const STEP_MS = 4000;

/** "16/12 às 14:30", no fuso de São Paulo. */
export function whenLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const date = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
  const time = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  return `${date} às ${time}`;
}

function SemDado() {
  return (
    <span className="an-badge" data-kind="semdado">
      Sem dado
    </span>
  );
}

function FactRow({ fact }: { fact: Fact }) {
  return (
    <li className="an-fact" data-semdado={fact.semDado || undefined}>
      <span className="an-fact-label">{fact.rotulo}</span>
      <span className="an-fact-text">
        {fact.semDado && <SemDado />} {fact.frase}
      </span>
    </li>
  );
}

function Facts({ fatos, open }: { fatos: readonly Fact[]; open: boolean }) {
  return (
    <details className="an-facts" open={open}>
      <summary>Números usados nesta análise</summary>
      <ul>
        {fatos
          .filter((f) => f.frase !== '')
          .map((f) => (
            <FactRow key={f.id} fact={f} />
          ))}
      </ul>
    </details>
  );
}

/** O que a Meta não mandou (alcance, visualizações) e por quê, sem culpar o dono. */
function MissingNote({ fatos }: { fatos: readonly Fact[] }) {
  const missing = fatos.filter((f) => f.semDado && (f.id === 'alcance' || f.id === 'visualizacoes'));
  if (missing.length === 0) return null;
  return (
    <p className="an-nodata" role="note">
      <SemDado /> {missing.map((f) => f.rotulo.toLowerCase()).join(' e ')}: {missing[0].frase.replace(/^[^:]*: sem dado\.\s*/i, '')}
    </p>
  );
}

function Result({ analise, outdated }: { analise: AnalysisView; outdated: boolean }) {
  return (
    <>
      {outdated && (
        <p className="an-note" role="note">
          Esta análise é dos {analise.periodo.dias} dias até {analise.periodo.ate.split('-').reverse().slice(0, 2).join('/')}. O período já andou: atualize para incluir os dias mais novos.
        </p>
      )}
      {analise.parcial && analise.motivoParcial && (
        <p className="an-note" data-kind="parcial" role="note">
          {analise.motivoParcial}
        </p>
      )}

      <p className="an-summary">{analise.resumo}</p>
      <MissingNote fatos={analise.fatos} />

      {analise.achados.length > 0 && (
        <section aria-label="O que o Analista achou">
          <h3 className="an-h">O que achei</h3>
          <ol className="an-findings">
            {analise.achados.map((a) => (
              <li key={a.titulo}>
                <h4>{a.titulo}</h4>
                <p>
                  <b>Os números:</b> {a.evidencia}
                </p>
                <p>
                  <b>O que pode significar:</b> {a.porque}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {analise.acoes.length > 0 && (
        <section aria-label="Próximos pedidos sugeridos">
          <h3 className="an-h">Próximos pedidos que sugiro</h3>
          <ul className="an-actions">
            {analise.acoes.map((a) => (
              <li key={a.objetivo}>
                <div>
                  <h4>
                    {a.titulo}
                    {a.formato && <span className="an-badge">{SUGGESTION_FORMAT_LABELS[a.formato]}</span>}
                  </h4>
                  <p>{a.objetivo}</p>
                </div>
                <Link className="btn btn-primary btn-small" href={askAgencyHref(a)}>
                  Pedir à agência
                </Link>
              </li>
            ))}
          </ul>
          <p className="an-note">O botão só abre a tela de Pedidos com o objetivo preenchido: você confere e confirma lá. O Analista não pede nada sozinho.</p>
        </section>
      )}

      <Facts fatos={analise.fatos} open={analise.parcial && analise.achados.length === 0} />
      <p className="an-note">
        Feita em {whenLabel(analise.geradaEm)}
        {analise.ia ? ` com ${analise.ia.provider}` : ''}. Usa só os números que o painel já coletou.
      </p>
    </>
  );
}

/** O cartão "O Analista" da Visão geral: explica o período, mostra o que achou e sugere os próximos pedidos. */
export default function AnalystCard({ period }: { period: PeriodId }) {
  const { state, reload } = useAccountData<AnalysisResponse>(analysisUrl(period));
  const [step, setStep] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = step !== null;

  // As etapas andam enquanto a IA trabalha; a última fica até a resposta chegar
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setStep((s) => (s === null ? s : Math.min(s + 1, STEPS.length - 1))), STEP_MS);
    return () => clearInterval(timer);
  }, [busy]);

  async function run(forcar: boolean) {
    setError(null);
    setStep(0);
    try {
      await requestAnalysis(period, forcar);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível analisar agora.');
    } finally {
      setStep(null);
    }
  }

  const analise = state.status === 'ok' ? state.data.analise : null;

  return (
    <section className="pn-card an-card" aria-label="O Analista" aria-busy={busy || state.status === 'loading'}>
      <header className="an-head">
        <div>
          <Eyebrow>O Analista</Eyebrow>
          <h2>O que os números dizem</h2>
        </div>
        <div className="an-head-actions">
          {analise?.parcial && (
            <span className="an-badge" data-kind="parcial">
              Análise parcial
            </span>
          )}
          {analise && (
            <button type="button" className="btn btn-quiet btn-small" onClick={() => void run(true)} disabled={busy}>
              {busy ? 'Analisando…' : 'Atualizar análise'}
            </button>
          )}
        </div>
      </header>

      {error && (
        <p className="an-error" role="alert">
          {error}
        </p>
      )}

      {busy && (
        <ol className="an-steps" role="status" aria-live="polite" aria-label="Andamento da análise">
          {STEPS.map((label, i) => (
            <li key={label} data-state={i < step ? 'done' : i === step ? 'now' : 'next'}>
              {label}
            </li>
          ))}
        </ol>
      )}

      {!busy && state.status === 'loading' && (
        <div className="an-skeleton" aria-label="Carregando a análise">
          <i />
          <i />
          <i />
        </div>
      )}

      {!busy && state.status === 'error' && (
        <div className="an-empty" role="alert">
          <p>{state.message}</p>
          <button type="button" className="btn btn-quiet btn-small" onClick={reload}>
            Tentar de novo
          </button>
        </div>
      )}

      {!busy && state.status === 'ok' && !analise && (
        <div className="an-empty">
          <h3>Ainda não analisei este período</h3>
          <p>O Analista lê os números que o painel já coletou, compara com o período anterior e explica o que aconteceu, em português simples.</p>
          <button type="button" className="btn btn-primary btn-small" onClick={() => void run(false)}>
            Analisar este período
          </button>
        </div>
      )}

      {!busy && state.status === 'ok' && analise && <Result analise={analise} outdated={state.data.desatualizada} />}
    </section>
  );
}
