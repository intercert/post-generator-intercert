'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAccountData } from '@/app/_conta/use-account-data';
import { BTN_PRIMARY_SM, BTN_QUIET_SM, PN_CARD_BASE } from '@/app/_painel/estilos';
import { Eyebrow } from '@/components/painel/ui';
import type { PeriodId } from '@/lib/account-view';
import { askAgencyHref, type AnalysisResponse, type AnalysisView, type Fact } from '@/lib/agents/analyst-types';
import { SUGGESTION_FORMAT_LABELS } from '@/lib/agents/suggestion-format';
import { createFromActionHref } from '@/lib/publishing/next-post';
import { analysisUrl, requestAnalysis } from './analyst-client';
import './analista.css';

const STEPS = ['Lendo os números da conta…', 'Comparando com o período anterior…', 'Escrevendo a explicação…'] as const;
const STEP_MS = 4000;

/** Selo pequeno (Sem dado, Análise parcial, formato da sugestão). */
const BADGE =
  'inline-flex items-center rounded-full border border-line-strong bg-surface-variant px-2.5 py-0.5 font-mono text-[0.6875rem] font-semibold tracking-[0.04em] whitespace-nowrap text-ink uppercase data-[kind=parcial]:border-[color-mix(in_srgb,var(--pop)_70%,var(--line-strong))] data-[kind=parcial]:bg-[color-mix(in_srgb,var(--pop)_22%,transparent)] data-[kind=semdado]:border-dashed data-[kind=semdado]:text-muted';
const NOTE =
  'text-[0.8125rem] leading-[1.5] text-muted data-[kind=parcial]:rounded-md data-[kind=parcial]:border-l-[3px] data-[kind=parcial]:border-l-pop data-[kind=parcial]:bg-surface-variant data-[kind=parcial]:px-3 data-[kind=parcial]:py-2.5 data-[kind=parcial]:text-ink';
const SECTION_TITLE = 'mb-2.5 text-[0.8125rem] font-semibold tracking-[0.06em] text-muted uppercase';
/** Cada achado e cada pedido sugerido. */
const ITEM = 'min-w-0 rounded-xl border border-line bg-surface-high px-4 py-3.5';
const ITEM_TITLE = 'mb-1.5 flex flex-wrap items-center gap-2 text-[0.9375rem]';
const ITEM_P = 'mt-1 text-[0.875rem] leading-[1.5] [overflow-wrap:anywhere]';
const STEP =
  'relative pl-[22px] text-[0.9375rem] text-muted before:absolute before:top-[0.45em] before:left-0.5 before:size-[9px] before:rounded-full before:border-2 before:border-line-strong data-[state=done]:text-ink data-[state=done]:before:border-ok data-[state=done]:before:bg-ok data-[state=now]:font-semibold data-[state=now]:text-ink data-[state=now]:before:animate-[an-pulse_1.1s_ease-in-out_infinite] data-[state=now]:before:border-accent-text motion-reduce:data-[state=now]:before:animate-none';
const SKELETON = '[display:block] h-3.5 rounded-md bg-surface-variant';
const EMPTY_P = 'max-w-[60ch] leading-[1.5] text-muted';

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
    <span className={BADGE} data-kind="semdado">
      Sem dado
    </span>
  );
}

function FactRow({ fact }: { fact: Fact }) {
  return (
    <li
      className="group grid grid-cols-[minmax(120px,200px)_1fr] gap-x-3.5 gap-y-1 border-t border-line py-2 text-[0.875rem] leading-[1.45] max-[640px]:grid-cols-[1fr]"
      data-semdado={fact.semDado || undefined}
    >
      <span className="text-muted">{fact.rotulo}</span>
      <span className="group-data-[semdado]:text-muted">
        {fact.semDado && <SemDado />} {fact.frase}
      </span>
    </li>
  );
}

function Facts({ fatos, open }: { fatos: readonly Fact[]; open: boolean }) {
  return (
    <details open={open}>
      <summary className="cursor-pointer text-[0.875rem] text-muted">Números usados nesta análise</summary>
      <ul className="mt-2.5 grid gap-1.5">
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
    <p className="flex flex-wrap items-baseline gap-1.5 rounded-[10px] border border-dashed border-line-strong px-3 py-2.5 text-[0.875rem] leading-[1.5] text-muted" role="note">
      <SemDado /> {missing.map((f) => f.rotulo.toLowerCase()).join(' e ')}: {missing[0].frase.replace(/^[^:]*: sem dado\.\s*/i, '')}
    </p>
  );
}

function Result({ analise, outdated }: { analise: AnalysisView; outdated: boolean }) {
  return (
    <>
      {outdated && (
        <p className={NOTE} role="note">
          Esta análise é dos {analise.periodo.dias} dias até {analise.periodo.ate.split('-').reverse().slice(0, 2).join('/')}. O período já andou: atualize para incluir os dias mais novos.
        </p>
      )}
      {analise.parcial && analise.motivoParcial && (
        <p className={NOTE} data-kind="parcial" role="note">
          {analise.motivoParcial}
        </p>
      )}

      <p className="max-w-[68ch] text-[1.0625rem] leading-[1.55]">{analise.resumo}</p>
      <MissingNote fatos={analise.fatos} />

      {analise.achados.length > 0 && (
        <section aria-label="O que o Analista achou">
          <h3 className={SECTION_TITLE}>O que achei</h3>
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3">
            {analise.achados.map((a) => (
              <li key={a.titulo} className={ITEM}>
                <h4 className={ITEM_TITLE}>{a.titulo}</h4>
                <p className={ITEM_P}>
                  <b className="font-semibold text-muted">Os números:</b> {a.evidencia}
                </p>
                <p className={ITEM_P}>
                  <b className="font-semibold text-muted">O que pode significar:</b> {a.porque}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {analise.acoes.length > 0 && (
        <section aria-label="Próximos pedidos sugeridos">
          <h3 className={SECTION_TITLE}>Próximos pedidos que sugiro</h3>
          <ul className="grid gap-3">
            {analise.acoes.map((a) => (
              <li key={a.objetivo} className={`${ITEM} flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5`}>
                <div className="min-w-0 flex-[1_1_240px]">
                  <h4 className={ITEM_TITLE}>
                    {a.titulo}
                    {a.formato && <span className={BADGE}>{SUGGESTION_FORMAT_LABELS[a.formato]}</span>}
                  </h4>
                  <p className={ITEM_P}>{a.objetivo}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 max-[640px]:w-full">
                  <Link className={`${BTN_PRIMARY_SM} max-[640px]:w-full max-[640px]:justify-center`} href={askAgencyHref(a)}>
                    Pedir à agência
                  </Link>
                  <Link className={`${BTN_QUIET_SM} max-[640px]:w-full max-[640px]:justify-center`} href={createFromActionHref(a)}>
                    Criar post
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          <p className={NOTE}>Os botões só abrem Pedidos ou o Criar post com o texto preenchido: você confere e confirma lá. O Analista não pede nada sozinho.</p>
        </section>
      )}

      <Facts fatos={analise.fatos} open={analise.parcial && analise.achados.length === 0} />
      <p className={NOTE}>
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
    <section className={`${PN_CARD_BASE} gap-[18px] border-line p-6`} aria-label="O Analista" aria-busy={busy || state.status === 'loading'}>
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div>
          <Eyebrow>O Analista</Eyebrow>
          <h2 className="mt-1.5 text-[1.25rem] tracking-[-0.01em]">O que os números dizem</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-[640px]:w-full">
          {analise?.parcial && (
            <span className={BADGE} data-kind="parcial">
              Análise parcial
            </span>
          )}
          {analise && (
            <button type="button" className={`${BTN_QUIET_SM} max-[640px]:w-full`} onClick={() => void run(true)} disabled={busy}>
              {busy ? 'Analisando…' : 'Atualizar análise'}
            </button>
          )}
        </div>
      </header>

      {error && (
        <p className="rounded-[10px] border border-danger px-3 py-2.5 text-[0.875rem] text-danger" role="alert">
          {error}
        </p>
      )}

      {busy && (
        <ol className="grid gap-2" role="status" aria-live="polite" aria-label="Andamento da análise">
          {STEPS.map((label, i) => (
            <li key={label} className={STEP} data-state={i < step ? 'done' : i === step ? 'now' : 'next'}>
              {label}
            </li>
          ))}
        </ol>
      )}

      {!busy && state.status === 'loading' && (
        <div className="grid gap-2.5" aria-label="Carregando a análise">
          <i className={`${SKELETON} w-[90%]`} />
          <i className={`${SKELETON} w-3/4`} />
          <i className={`${SKELETON} w-[55%]`} />
        </div>
      )}

      {!busy && state.status === 'error' && (
        <div className="grid justify-items-start gap-2" role="alert">
          <p className={EMPTY_P}>{state.message}</p>
          <button type="button" className={BTN_QUIET_SM} onClick={reload}>
            Tentar de novo
          </button>
        </div>
      )}

      {!busy && state.status === 'ok' && !analise && (
        <div className="grid justify-items-start gap-2">
          <h3>Ainda não analisei este período</h3>
          <p className={EMPTY_P}>O Analista lê os números que o painel já coletou, compara com o período anterior e explica o que aconteceu, em português simples.</p>
          <button type="button" className={BTN_PRIMARY_SM} onClick={() => void run(false)}>
            Analisar este período
          </button>
        </div>
      )}

      {!busy && state.status === 'ok' && analise && <Result analise={analise} outdated={state.data.desatualizada} />}
    </section>
  );
}
