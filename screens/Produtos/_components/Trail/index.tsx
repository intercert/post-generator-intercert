'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { BTN_PRIMARY_SM, BTN_QUIET_SM, ERROR_BOX, PN_NOTE } from '@/styles/painel';
import PieceList from '../PieceList';
import type { TrailProps, TrailStepViewProps } from './types';

const LINK = `${BTN_QUIET_SM} no-underline`;
const TONES = { feito: 'text-ok', esperando: 'text-pop-text', trabalhando: 'text-accent-text animate-pulse', parado: 'text-muted' } as const;

function Step({ numero, titulo, agente, tom, situacao, children }: TrailStepViewProps) {
  return (
    <li className="rounded-[14px] border border-line p-3">
      <div className="flex items-start gap-2.5">
        <span className="flex size-6 flex-none items-center justify-center rounded-full bg-surface-variant text-[0.75rem] font-semibold">{numero}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[0.9375rem] font-semibold">{titulo}</h3>
          <p className="text-[0.75rem] text-muted">{agente}</p>
          <p className={`mt-0.5 text-[0.75rem] font-semibold ${TONES[tom]}`} aria-live="polite">
            {situacao}
          </p>
        </div>
      </div>
      {children}
    </li>
  );
}

const Body = ({ children }: { children: ReactNode }) => <div className="mt-2 flex flex-col gap-2 text-[0.8125rem]">{children}</div>;
const Actions = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap gap-2">{children}</div>;

/** Os passos do produto e quem está trabalhando em cada um. Nada é publicado daqui. */
export default function Trail({ controller }: TrailProps) {
  const { trail, working, error, notice, run } = controller;
  const busy = working !== null || trail === null;
  const strategy = trail?.estrategia ?? null;
  const funnel = trail?.funil ?? null;
  const pieces = trail?.conteudo ?? null;
  const ready = pieces?.filter((p) => p.roteiro).length ?? 0;
  const writing = working?.passo === 'conteudo' ? working : null;

  return (
    <div className="flex flex-col gap-3 p-3">
      <h2 className="px-1 text-[0.8125rem] font-semibold text-muted">Trilha do produto</h2>
      {error ? (
        <p className={ERROR_BOX} role="alert">
          {error}
        </p>
      ) : null}
      {notice ? <p className={PN_NOTE}>{notice}</p> : null}
      <ol className="flex flex-col gap-2">
        <Step
          numero={1}
          titulo="Estratégia"
          agente="Estrategista"
          tom={working?.passo === 'estrategia' ? 'trabalhando' : strategy ? 'feito' : 'parado'}
          situacao={working?.passo === 'estrategia' ? 'Trabalhando…' : strategy ? 'Feito' : 'Não começou'}
        >
          <Body>
            {strategy ? (
              <>
                <p className="font-semibold">{strategy.titulo}</p>
                <p className="line-clamp-4 text-muted">{strategy.resumo}</p>
              </>
            ) : (
              <p className="text-muted">Usa a ficha e o que vocês conversaram.</p>
            )}
            <Actions>
              {strategy ? (
                <Link className={LINK} href={`/campanha?passo=plano&parte=estrategia&id=${strategy.id}`}>
                  Abrir
                </Link>
              ) : null}
              <button type="button" className={strategy ? BTN_QUIET_SM : BTN_PRIMARY_SM} disabled={busy} onClick={() => run('estrategia')}>
                {strategy ? 'Refazer' : 'Gerar estratégia'}
              </button>
            </Actions>
          </Body>
        </Step>

        <Step
          numero={2}
          titulo="Funil de vendas"
          agente="Arquiteto de funil"
          tom={working?.passo === 'funil' ? 'trabalhando' : !funnel ? 'parado' : funnel.estado === 'aprovado' ? 'feito' : 'esperando'}
          situacao={working?.passo === 'funil' ? 'Trabalhando…' : !funnel ? 'Não começou' : funnel.estado === 'aprovado' ? 'Aprovado' : 'Esperando sua aprovação'}
        >
          <Body>
            {funnel ? (
              <>
                <p className="font-semibold">{funnel.titulo}</p>
                <p className="text-muted">{funnel.totalPecas} peças planejadas</p>
              </>
            ) : !strategy ? (
              <p className="text-muted">Começa depois da estratégia.</p>
            ) : null}
            <Actions>
              {funnel ? (
                <Link className={LINK} href={`/campanha?passo=plano&parte=funil&id=${funnel.id}`}>
                  Abrir
                </Link>
              ) : null}
              {funnel?.estado === 'rascunho' ? (
                <Link className={`${BTN_PRIMARY_SM} no-underline`} href="/aprovacoes">
                  Aprovar
                </Link>
              ) : strategy ? (
                <button type="button" className={funnel ? BTN_QUIET_SM : BTN_PRIMARY_SM} disabled={busy} onClick={() => run('funil')}>
                  {funnel ? 'Gerar outro' : 'Gerar funil'}
                </button>
              ) : null}
            </Actions>
          </Body>
        </Step>

        <Step
          numero={3}
          titulo="Conteúdo"
          agente="Roteirista e Diretor de arte"
          tom={writing ? 'trabalhando' : pieces && ready === pieces.length && ready > 0 ? 'feito' : ready > 0 ? 'esperando' : 'parado'}
          situacao={writing ? 'Trabalhando…' : !pieces ? 'Não começou' : ready === 0 ? 'Pronto para começar' : `${ready} de ${pieces.length} roteiros prontos`}
        >
          {pieces ? (
            <PieceList pieces={pieces} writingId={writing?.pecaId ?? null} busy={busy} onWrite={(id) => run('conteudo', id)} />
          ) : (
            <Body>
              <p className="text-muted">Começa quando o funil for aprovado.</p>
            </Body>
          )}
        </Step>
        <Step numero={4} titulo="Postagem" agente="Você" tom="parado" situacao="Publicar ou agendar">
          <Body>
            <p className="text-muted">Crie a arte de cada peça e publique ou agende pelo dia dela no Calendário.</p>
            <Actions>
              <Link className={LINK} href="/calendario">
                Abrir o Calendário
              </Link>
            </Actions>
          </Body>
        </Step>
        <Step numero={5} titulo="Resultados" agente="Analista" tom="parado" situacao="Depois de publicar">
          <Body>
            <Actions>
              <Link className={LINK} href="/visao-geral?ver=publicacoes">
                Ver os resultados
              </Link>
            </Actions>
          </Body>
        </Step>
      </ol>
    </div>
  );
}
